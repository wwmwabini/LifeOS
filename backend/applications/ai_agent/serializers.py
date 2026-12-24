"""DRF serializers for the AI Assistant API."""

import json
import re

from django.utils.text import slugify
from rest_framework import serializers

from .crypto import mask
from .http_tools import validate_config
from .models import (
    Agent,
    AgentRun,
    AssistantSettings,
    MemoryStore,
    PackArticle,
    PackQuestion,
    RunStep,
    StudyPack,
    Tool,
    ToolCategory,
)
from .notifications import EVENTS
from .options import clean_options
from .tools.base import REGISTRY

READ_ONLY = ('id', 'created_at', 'updated_at')


class SecretField(serializers.CharField):
    """Accepts a secret but only ever returns a short hint of it.

    Omit the field to keep the stored value; send '' to clear it.
    """

    def __init__(self, **kwargs) -> None:
        super().__init__(required=False, allow_blank=True, **kwargs)

    def to_representation(self, value) -> str:
        return mask(value)


class OwnedRelatedField(serializers.PrimaryKeyRelatedField):
    """Relation limited to records of the current user."""

    def get_queryset(self):
        return super().get_queryset().filter(user=self.context['request'].user)


class OptionsField(serializers.JSONField):
    """OpenRouter options validated against the catalogue."""

    def to_internal_value(self, data):
        try:
            return clean_options(super().to_internal_value(data))
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class MemoryStoreSerializer(serializers.ModelSerializer):
    """Memory instance configuration."""

    api_key = SecretField()

    class Meta:
        model = MemoryStore
        fields = (
            'id', 'name', 'provider', 'base_url', 'api_key', 'namespace',
            'top_k', 'threshold', 'rerank', 'created_at', 'updated_at',
        )
        read_only_fields = READ_ONLY
        extra_kwargs = {
            'top_k': {'min_value': 1, 'max_value': 100},
            'threshold': {'min_value': 0, 'max_value': 1},
        }


class AssistantSettingsSerializer(serializers.ModelSerializer):
    """Defaults inherited by all agents."""

    openrouter_api_key = SecretField()
    default_options = OptionsField(required=False)
    default_memory = OwnedRelatedField(
        queryset=MemoryStore.objects.all(), allow_null=True, required=False
    )

    class Meta:
        model = AssistantSettings
        fields = (
            'openrouter_api_key', 'default_model', 'default_options',
            'default_memory', 'notification_email', 'email_events',
            'updated_at',
        )
        read_only_fields = ('updated_at',)

    def validate_email_events(self, value) -> list[str]:
        if not isinstance(value, list) or any(v not in EVENTS for v in value):
            raise serializers.ValidationError(
                f'Choose from: {", ".join(EVENTS)}.'
            )
        return value


class ToolCategorySerializer(serializers.ModelSerializer):
    """Tool category with its number of tools."""

    tool_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = ToolCategory
        fields = ('id', 'key', 'name', 'description', 'order', 'tool_count')
        read_only_fields = ('id', 'key')

    def validate_name(self, value: str) -> str:
        user = self.context['request'].user
        clash = ToolCategory.objects.filter(user=user, name__iexact=value)
        if self.instance:
            clash = clash.exclude(id=self.instance.id)
        if clash.exists():
            raise serializers.ValidationError(
                'You already have a category with this name.'
            )
        return value

    def create(self, validated_data):
        base = slugify(validated_data['name'])[:70] or 'category'
        key, number = base, 2
        while ToolCategory.objects.filter(
            user=validated_data['user'], key=key
        ).exists():
            key, number = f'{base}-{number}', number + 1
        return super().create({**validated_data, 'key': key})


class ToolSerializer(serializers.ModelSerializer):
    """Tool definition. Built-in tools are defined in code, so only their
    category and on/off switch can change."""

    BUILTIN_EDITABLE = {'category', 'is_enabled'}

    category = OwnedRelatedField(queryset=ToolCategory.objects.all())
    secret_headers = serializers.JSONField(write_only=True, required=False)
    secret_header_names = serializers.SerializerMethodField()
    is_available = serializers.SerializerMethodField()

    class Meta:
        model = Tool
        fields = (
            'id', 'category', 'kind', 'key', 'name', 'description',
            'parameters', 'config', 'secret_headers', 'secret_header_names',
            'is_enabled', 'is_available', 'created_at', 'updated_at',
        )
        read_only_fields = READ_ONLY

    def get_secret_header_names(self, obj: Tool) -> list[str]:
        return sorted(json.loads(obj.secret_headers or '{}'))

    def get_is_available(self, obj: Tool) -> bool:
        return obj.kind != Tool.Kind.BUILTIN or obj.key in REGISTRY

    def validate_kind(self, value: str) -> str:
        if self.instance:
            if value != self.instance.kind:
                raise serializers.ValidationError('Cannot be changed.')
        elif value == Tool.Kind.BUILTIN:
            raise serializers.ValidationError(
                'Built-in tools are added in code.'
            )
        return value

    def validate_key(self, value: str) -> str:
        if not re.fullmatch(r'[A-Za-z][A-Za-z0-9_-]{0,63}', value):
            raise serializers.ValidationError(
                'Use letters, numbers, "_" and "-", starting with a letter.'
            )
        clash = Tool.objects.filter(
            user=self.context['request'].user, key=value
        )
        if self.instance:
            clash = clash.exclude(id=self.instance.id)
        if clash.exists() or (
            value in REGISTRY
            and not (self.instance and self.instance.key == value)
        ):
            raise serializers.ValidationError(
                'Another tool already uses this function name.'
            )
        return value

    def validate_parameters(self, value) -> dict:
        if not value:
            return {'type': 'object', 'properties': {}, 'required': []}
        if (
            not isinstance(value, dict)
            or value.get('type') != 'object'
            or not isinstance(value.get('properties', {}), dict)
            or not all(
                isinstance(p, dict)
                for p in value.get('properties', {}).values()
            )
            or not isinstance(value.get('required', []), list)
            or not all(isinstance(n, str) for n in value.get('required', []))
        ):
            raise serializers.ValidationError(
                'Must be a JSON Schema of type "object".'
            )
        return value

    def validate_secret_headers(self, value) -> str:
        if not isinstance(value, dict) or not all(
            isinstance(v, str) for v in value.values()
        ):
            raise serializers.ValidationError(
                'Must be an object of header names and values.'
            )
        # A blank value means "keep what is stored under this name".
        stored = (
            json.loads(self.instance.secret_headers or '{}')
            if self.instance else {}
        )
        merged = {k: v or stored.get(k, '') for k, v in value.items()}
        merged = {k: v for k, v in merged.items() if v}
        return json.dumps(merged) if merged else ''

    def validate(self, attrs: dict) -> dict:
        kind = attrs.get('kind') or getattr(self.instance, 'kind', None)
        if kind == Tool.Kind.BUILTIN:
            locked = attrs.keys() - self.BUILTIN_EDITABLE - {'kind'}
            if locked:
                raise serializers.ValidationError(
                    'Built-in tools are defined in code; only the category '
                    'and on/off switch can change here.'
                )
            return attrs
        if 'config' in attrs or not self.instance:
            config = attrs.get('config') or {}
            if not isinstance(config, dict):
                raise serializers.ValidationError(
                    {'config': 'Must be an object.'}
                )
            if kind == Tool.Kind.HTTP:
                try:
                    attrs['config'] = validate_config(config)
                except ValueError as exc:
                    raise serializers.ValidationError(
                        {'config': str(exc)}
                    ) from exc
            else:
                attrs['config'] = self._server_tool(config)
        return attrs

    @staticmethod
    def _server_tool(config: dict) -> dict:
        kind = str(config.get('type', ''))
        parameters = config.get('parameters') or {}
        if not re.fullmatch(r'openrouter:[a-z0-9_]+', kind):
            raise serializers.ValidationError(
                {'config': 'Type must look like "openrouter:web_search".'}
            )
        if not isinstance(parameters, dict):
            raise serializers.ValidationError(
                {'config': 'Parameters must be an object.'}
            )
        return {'type': kind, 'parameters': parameters}


class AgentSerializer(serializers.ModelSerializer):
    """Agent configuration."""

    openrouter_api_key = SecretField()
    options = OptionsField(required=False)
    memory = OwnedRelatedField(
        queryset=MemoryStore.objects.all(), allow_null=True, required=False
    )
    tools = OwnedRelatedField(
        queryset=Tool.objects.all(), many=True, required=False
    )

    class Meta:
        model = Agent
        fields = (
            'id', 'name', 'description', 'system_prompt', 'status', 'model',
            'openrouter_api_key', 'options', 'memory_mode', 'memory',
            'memory_private', 'memory_auto_recall', 'memory_auto_save',
            'tools', 'max_rounds', 'max_cost_usd', 'created_at',
            'updated_at',
        )
        read_only_fields = READ_ONLY
        extra_kwargs = {
            'max_rounds': {'min_value': 1, 'max_value': 100},
            'max_cost_usd': {'min_value': 0},
        }

    def validate(self, attrs: dict) -> dict:
        def value(name):
            return attrs.get(name, getattr(self.instance, name, None))

        if (
            value('memory_mode') == Agent.MemoryMode.CUSTOM
            and value('memory') is None
        ):
            raise serializers.ValidationError(
                {'memory': 'Choose which memory to use.'}
            )
        return attrs


class RunStepSerializer(serializers.ModelSerializer):
    """One tool call within a run."""

    class Meta:
        model = RunStep
        fields = (
            'id', 'tool_key', 'tool_name', 'arguments', 'result', 'is_error',
            'duration_ms', 'created_at',
        )


class AgentRunListSerializer(serializers.ModelSerializer):
    """Run summary for lists."""

    class Meta:
        model = AgentRun
        fields = (
            'id', 'agent', 'agent_name', 'task', 'status', 'error', 'model',
            'prompt_tokens', 'completion_tokens', 'cost_usd', 'created_at',
            'finished_at', 'attempts', 'next_retry_at',
        )
        read_only_fields = fields


class AgentRunSerializer(AgentRunListSerializer):
    """Run with its answer, steps and any study pack it produced."""

    steps = RunStepSerializer(many=True, read_only=True)
    study_packs = serializers.PrimaryKeyRelatedField(
        many=True, read_only=True
    )

    class Meta(AgentRunListSerializer.Meta):
        fields = (
            *AgentRunListSerializer.Meta.fields,
            'output', 'steps', 'study_packs',
        )
        read_only_fields = fields


class PackArticleSerializer(serializers.ModelSerializer):
    """Article in a pack; only its done flag is editable."""

    class Meta:
        model = PackArticle
        fields = (
            'id', 'title', 'url', 'publication', 'why_read', 'key_points',
            'is_done',
        )
        read_only_fields = fields[:-1]


class PackQuestionSerializer(serializers.ModelSerializer):
    """Question in a pack; only its done flag is editable."""

    class Meta:
        model = PackQuestion
        fields = (
            'id', 'question', 'origin', 'source_title', 'source_url',
            'scriptures', 'study_question', 'is_done',
        )
        read_only_fields = fields[:-1]


class StudyPackSerializer(serializers.ModelSerializer):
    """Study pack with all its material."""

    articles = PackArticleSerializer(many=True, read_only=True)
    questions = PackQuestionSerializer(many=True, read_only=True)

    class Meta:
        model = StudyPack
        fields = (
            'id', 'run', 'topic', 'overview', 'key_scriptures', 'is_studied',
            'study_topic', 'articles', 'questions', 'created_at',
            'updated_at',
        )
        read_only_fields = (*READ_ONLY, 'run', 'key_scriptures', 'study_topic')
