"""DRF views for the AI Assistant API."""

from django.db.models import Count
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import mixins, permissions, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from applications.bible_study.models import StudyTopic
from core.permissions.drf import IsOwner

from . import openrouter
from . import preparation
from .memory import MemoryStoreError, get_provider
from .models import (
    Agent,
    AgentRun,
    MemoryStore,
    StudyPack,
    Tool,
    ToolCategory,
)
from .options import catalogue
from .runner import (
    RunRefused,
    heal_runs,
    retry_run,
    run_tool,
    start_run,
)
from .serializers import (
    AgentRunListSerializer,
    AgentRunSerializer,
    AgentSerializer,
    AssistantSettingsSerializer,
    MemoryStoreSerializer,
    PackArticleSerializer,
    PackQuestionSerializer,
    StudyPackSerializer,
    ToolCategorySerializer,
    ToolSerializer,
)
from .services import (
    create_topic_from_pack,
    ensure_assistant_defaults,
    general_category,
    send_questions_to_log,
)
from .tools.base import ToolContext, ToolError


def _problem(message, code=status.HTTP_400_BAD_REQUEST) -> Response:
    return Response({'detail': str(message)}, status=code)


class _OwnedMixin:
    """Limit records to the authenticated owner."""

    permission_classes = (permissions.IsAuthenticated, IsOwner)

    def get_queryset(self):
        return super().get_queryset().filter(user=self.request.user)

    def perform_create(self, serializer) -> None:
        serializer.save(user=self.request.user)


class SettingsView(APIView):
    """Read or update the defaults inherited by every agent."""

    def get(self, request: Request) -> Response:
        config = ensure_assistant_defaults(request.user)
        return Response(AssistantSettingsSerializer(config).data)

    def patch(self, request: Request) -> Response:
        serializer = AssistantSettingsSerializer(
            ensure_assistant_defaults(request.user),
            data=request.data,
            partial=True,
            context={'request': request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class OptionCatalogueView(APIView):
    """Describe every configurable OpenRouter option."""

    def get(self, _request: Request) -> Response:
        return Response(catalogue())


class ModelListView(APIView):
    """List models currently offered by OpenRouter."""

    def get(self, _request: Request) -> Response:
        try:
            return Response(openrouter.list_models())
        except openrouter.OpenRouterError as exc:
            return _problem(exc, status.HTTP_502_BAD_GATEWAY)


class KeyCheckView(APIView):
    """Check a typed key, or the saved default, against OpenRouter."""

    def post(self, request: Request) -> Response:
        config = ensure_assistant_defaults(request.user)
        key = str(request.data.get('api_key') or '').strip()
        key = key or config.openrouter_api_key
        if not key:
            return _problem('Enter an OpenRouter key first.')
        try:
            return Response(openrouter.key_info(key))
        except openrouter.OpenRouterError as exc:
            return _problem(exc)


class PrepareStudyTopicView(APIView):
    """Start the user's configured research agent for one topic."""

    permission_classes = (permissions.IsAuthenticated,)

    def post(self, request: Request) -> Response:
        topic_id = str(request.data.get('topic_id') or '').strip()
        topic = get_object_or_404(StudyTopic, id=topic_id, user=request.user)
        try:
            report = preparation.prepare(
                topic_id=str(topic.id),
                user_email=request.user.email,
                background=True,
            )
        except (ValueError, RunRefused) as exc:
            return _problem(exc)
        return Response({'report': report}, status=status.HTTP_202_ACCEPTED)


class MemoryStoreViewSet(_OwnedMixin, viewsets.ModelViewSet):
    """Manage memory instances and what they contain."""

    queryset = MemoryStore.objects.all()
    serializer_class = MemoryStoreSerializer

    @action(detail=True, methods=['get', 'post'])
    def items(self, request: Request, pk=None) -> Response:
        """List remembered facts, or add one."""
        provider = get_provider(self.get_object())
        try:
            if request.method == 'POST':
                content = str(request.data.get('content') or '').strip()
                if not content:
                    return _problem('Enter something to remember.')
                provider.add(content)
                return Response(status=status.HTTP_204_NO_CONTENT)
            return Response(provider.recent())
        except MemoryStoreError as exc:
            return _problem(exc)

    @action(
        detail=True, methods=['delete'], url_path='items/(?P<item_id>[\\w-]+)'
    )
    def forget(self, _request: Request, pk=None, item_id='') -> Response:
        """Delete one remembered fact."""
        try:
            get_provider(self.get_object()).delete(item_id)
        except MemoryStoreError as exc:
            return _problem(exc)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ToolCategoryViewSet(_OwnedMixin, viewsets.ModelViewSet):
    """Manage tool categories."""

    queryset = ToolCategory.objects.all()
    serializer_class = ToolCategorySerializer

    def get_queryset(self):
        # Aggregation discards the model's default ordering.
        return (
            super()
            .get_queryset()
            .annotate(tool_count=Count('tools'))
            .order_by('order', 'name')
        )

    def list(self, request: Request, *args, **kwargs) -> Response:
        ensure_assistant_defaults(request.user)
        return super().list(request, *args, **kwargs)

    def perform_destroy(self, instance: ToolCategory) -> None:
        if instance.key == ToolCategory.GENERAL_KEY:
            raise serializers.ValidationError(
                {'detail': 'The General category cannot be deleted.'}
            )
        instance.tools.update(category=general_category(instance.user))
        instance.delete()


class ToolViewSet(_OwnedMixin, viewsets.ModelViewSet):
    """Manage tools; built-in ones appear automatically."""

    queryset = Tool.objects.all()
    serializer_class = ToolSerializer
    filterset_fields = ('category', 'kind', 'is_enabled')
    search_fields = ('name', 'key', 'description')

    def list(self, request: Request, *args, **kwargs) -> Response:
        ensure_assistant_defaults(request.user)
        return super().list(request, *args, **kwargs)

    def perform_destroy(self, instance: Tool) -> None:
        if instance.kind == Tool.Kind.BUILTIN and self.get_serializer(
            instance
        ).data['is_available']:
            raise serializers.ValidationError(
                {'detail': 'Built-in tools can be switched off, not deleted.'}
            )
        instance.delete()

    @action(detail=False, methods=['post'])
    def move(self, request: Request) -> Response:
        """Move several tools to another category."""
        category = get_object_or_404(
            ToolCategory, id=request.data.get('category'), user=request.user
        )
        ids = request.data.get('tools')
        if not isinstance(ids, list):
            return _problem('Choose the tools to move.')
        self.get_queryset().filter(id__in=ids).update(category=category)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'])
    def test(self, request: Request, pk=None) -> Response:
        """Run the tool once with the given arguments."""
        tool = self.get_object()
        config = ensure_assistant_defaults(request.user)
        store = config.default_memory
        context = ToolContext(
            user=request.user, memory=get_provider(store) if store else None
        )
        try:
            result = run_tool(tool, request.data.get('arguments'), context)
        except ToolError as exc:
            return _problem(exc)
        return Response({'result': result})


class AgentViewSet(_OwnedMixin, viewsets.ModelViewSet):
    """Manage agents and give them tasks."""

    queryset = Agent.objects.prefetch_related('tools')
    serializer_class = AgentSerializer

    def list(self, request: Request, *args, **kwargs) -> Response:
        ensure_assistant_defaults(request.user)
        return super().list(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def run(self, request: Request, pk=None) -> Response:
        """Start working on a task in the background."""
        task = str(request.data.get('task') or '').strip()
        if not task:
            return _problem('Describe what the agent should do.')
        try:
            history = request.data.get('history')
            if history is not None:
                if not isinstance(history, list):
                    return _problem('History must be a list.')
                # Only plain turns: a client must not inject system messages.
                history = [
                    {'role': m['role'], 'content': str(m['content'])[:8000]}
                    for m in history[-12:]
                    if isinstance(m, dict)
                    and m.get('role') in ('user', 'assistant')
                    and m.get('content')
                ]
            run = start_run(self.get_object(), task, history)
        except RunRefused as exc:
            return _problem(exc)
        run.refresh_from_db()
        return Response(
            AgentRunSerializer(run).data, status=status.HTTP_201_CREATED
        )


class AgentRunViewSet(
    _OwnedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Follow, stop and delete runs."""

    queryset = AgentRun.objects.all()
    filterset_fields = ('agent', 'status')

    def get_serializer_class(self):
        if self.action == 'list':
            return AgentRunListSerializer
        return AgentRunSerializer

    def list(self, request: Request) -> Response:
        heal_runs(request.user)
        runs = self.filter_queryset(self.get_queryset())[:100]
        return Response(self.get_serializer(runs, many=True).data)

    def perform_destroy(self, instance: AgentRun) -> None:
        if instance.status in AgentRun.LIVE_STATUSES:
            raise serializers.ValidationError(
                {'detail': 'Stop the run before deleting it.'}
            )
        instance.delete()

    @action(detail=True, methods=['post'])
    def retry(self, _request: Request, pk=None) -> Response:
        """Start a failed or stopped run again."""
        run = self.get_object()
        try:
            retry_run(run)
        except RunRefused as exc:
            return _problem(exc)
        run.refresh_from_db()
        return Response(AgentRunSerializer(run).data)

    @action(detail=True, methods=['post'])
    def cancel(self, _request: Request, pk=None) -> Response:
        """Stop a run after its current step."""
        run = self.get_object()
        AgentRun.objects.filter(
            id=run.id, status__in=AgentRun.LIVE_STATUSES
        ).update(
            status=AgentRun.Status.CANCELLED, finished_at=timezone.now()
        )
        run.refresh_from_db()
        return Response(AgentRunSerializer(run).data)


class StudyPackViewSet(
    _OwnedMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Use the study material agents have prepared."""

    queryset = StudyPack.objects.prefetch_related('articles', 'questions')
    serializer_class = StudyPackSerializer
    search_fields = ('topic', 'overview')
    filterset_fields = ('is_studied',)

    def _update_item(self, request, items, item_id, serializer_class):
        item = get_object_or_404(items, id=item_id)
        serializer = serializer_class(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    @action(
        detail=True, methods=['patch'],
        url_path='articles/(?P<item_id>[0-9a-f-]{36})',
    )
    def article(self, request: Request, pk=None, item_id='') -> Response:
        """Mark an article as read."""
        return self._update_item(
            request, self.get_object().articles, item_id,
            PackArticleSerializer,
        )

    @action(
        detail=True, methods=['patch'],
        url_path='questions/(?P<item_id>[0-9a-f-]{36})',
    )
    def question(self, request: Request, pk=None, item_id='') -> Response:
        """Mark a question as considered."""
        return self._update_item(
            request, self.get_object().questions, item_id,
            PackQuestionSerializer,
        )

    @action(detail=True, methods=['post'], url_path='send-questions')
    def send_questions(self, request: Request, pk=None) -> Response:
        """Copy questions into the Berean Study Log."""
        ids = request.data.get('questions')
        if ids is not None and not isinstance(ids, list):
            return _problem('Questions must be a list.')
        send_questions_to_log(self.get_object(), ids)
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=True, methods=['post'], url_path='create-topic')
    def create_topic(self, _request: Request, pk=None) -> Response:
        """Turn the pack into a study topic."""
        create_topic_from_pack(self.get_object())
        return Response(self.get_serializer(self.get_object()).data)
