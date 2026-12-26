import { apiRequest } from '../../../services/api';
import {
  Agent,
  AssistantSettings,
  MemoryItem,
  MemoryStore,
  OpenRouterModel,
  OptionSpec,
  Run,
  RunSummary,
  StudyPack,
  Tool,
  ToolCategory,
} from '../types';

const BASE = '/ai-agent';

const send = <T>(method: string, path: string, body?: unknown) =>
  apiRequest<T>(`${BASE}${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

/** Create when there is no id, otherwise update. */
const save = <T>(collection: string, id: string | undefined, body: unknown) =>
  id
    ? send<T>('PATCH', `/${collection}/${id}/`, body)
    : send<T>('POST', `/${collection}/`, body);

export const assistantService = {
  getSettings: () => send<AssistantSettings>('GET', '/settings/'),
  saveSettings: (body: Partial<AssistantSettings>) =>
    send<AssistantSettings>('PATCH', '/settings/', body),
  getOptions: () => send<OptionSpec[]>('GET', '/options/'),
  getModels: () => send<OpenRouterModel[]>('GET', '/models/'),
  checkKey: (apiKey: string) =>
    send<{
      label: string | null;
      usage: number | null;
      limit: number | null;
      limit_remaining: number | null;
    }>('POST', '/check-key/', { api_key: apiKey }),

  getAgents: () => send<Agent[]>('GET', '/agents/'),
  saveAgent: (id: string | undefined, body: Partial<Agent>) =>
    save<Agent>('agents', id, body),
  deleteAgent: (id: string) => send<void>('DELETE', `/agents/${id}/`),
  runAgent: (id: string, task: string, history?: Array<{ role: string; content: string }>) =>
    send<Run>('POST', `/agents/${id}/run/`, { task, history }),

  getCategories: () => send<ToolCategory[]>('GET', '/tool-categories/'),
  saveCategory: (id: string | undefined, body: Partial<ToolCategory>) =>
    save<ToolCategory>('tool-categories', id, body),
  deleteCategory: (id: string) => send<void>('DELETE', `/tool-categories/${id}/`),

  getTools: () => send<Tool[]>('GET', '/tools/'),
  saveTool: (
    id: string | undefined,
    body: Partial<Tool> & { secret_headers?: Record<string, string> }
  ) => save<Tool>('tools', id, body),
  deleteTool: (id: string) => send<void>('DELETE', `/tools/${id}/`),
  moveTools: (tools: string[], category: string) =>
    send<void>('POST', '/tools/move/', { tools, category }),
  testTool: (id: string, args: Record<string, unknown>) =>
    send<{ result: string }>('POST', `/tools/${id}/test/`, { arguments: args }),

  getMemories: () => send<MemoryStore[]>('GET', '/memories/'),
  saveMemory: (id: string | undefined, body: Partial<MemoryStore>) =>
    save<MemoryStore>('memories', id, body),
  deleteMemory: (id: string) => send<void>('DELETE', `/memories/${id}/`),
  getMemoryItems: (id: string) => send<MemoryItem[]>('GET', `/memories/${id}/items/`),
  addMemoryItem: (id: string, content: string) =>
    send<void>('POST', `/memories/${id}/items/`, { content }),
  deleteMemoryItem: (id: string, itemId: string) =>
    send<void>('DELETE', `/memories/${id}/items/${itemId}/`),

  getRuns: () => send<RunSummary[]>('GET', '/runs/'),
  getRun: (id: string) => send<Run>('GET', `/runs/${id}/`),
  retryRun: (id: string) => send<Run>('POST', `/runs/${id}/retry/`),
  cancelRun: (id: string) => send<Run>('POST', `/runs/${id}/cancel/`),
  deleteRun: (id: string) => send<void>('DELETE', `/runs/${id}/`),

  getPacks: () => send<StudyPack[]>('GET', '/study-packs/'),
  prepareStudyTopic: (topicId: string) =>
    send<{ report: string[] }>('POST', '/prepare-study/', { topic_id: topicId }),
  savePack: (id: string, body: Partial<StudyPack>) =>
    send<StudyPack>('PATCH', `/study-packs/${id}/`, body),
  deletePack: (id: string) => send<void>('DELETE', `/study-packs/${id}/`),
  markPackItem: (
    packId: string,
    kind: 'articles' | 'questions',
    itemId: string,
    isDone: boolean
  ) =>
    send<unknown>('PATCH', `/study-packs/${packId}/${kind}/${itemId}/`, {
      is_done: isDone,
    }),
  sendQuestions: (id: string, questions?: string[]) =>
    send<StudyPack>(
      'POST',
      `/study-packs/${id}/send-questions/`,
      questions ? { questions } : {}
    ),
  createTopic: (id: string) =>
    send<StudyPack>('POST', `/study-packs/${id}/create-topic/`),
};
