"""Admin registrations for the AI Assistant.

Secrets are excluded: the admin would otherwise display them decrypted.
"""

from django.contrib import admin

from .models import (
    Agent,
    AgentRun,
    AssistantSettings,
    MemoryStore,
    StudyPack,
    Tool,
    ToolCategory,
)


@admin.register(AssistantSettings)
class AssistantSettingsAdmin(admin.ModelAdmin):
    exclude = ('openrouter_api_key',)
    list_display = ('user', 'default_model')


@admin.register(MemoryStore)
class MemoryStoreAdmin(admin.ModelAdmin):
    exclude = ('api_key',)
    list_display = ('name', 'provider', 'user')


@admin.register(ToolCategory)
class ToolCategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'key', 'order', 'user')


@admin.register(Tool)
class ToolAdmin(admin.ModelAdmin):
    exclude = ('secret_headers',)
    list_display = ('name', 'key', 'kind', 'category', 'is_enabled', 'user')
    list_filter = ('kind', 'is_enabled')
    search_fields = ('name', 'key', 'description')


@admin.register(Agent)
class AgentAdmin(admin.ModelAdmin):
    exclude = ('openrouter_api_key',)
    list_display = ('name', 'status', 'model', 'user')
    list_filter = ('status',)


@admin.register(AgentRun)
class AgentRunAdmin(admin.ModelAdmin):
    list_display = ('agent_name', 'status', 'model', 'cost_usd', 'created_at')
    list_filter = ('status',)


@admin.register(StudyPack)
class StudyPackAdmin(admin.ModelAdmin):
    list_display = ('topic', 'is_studied', 'user', 'created_at')
