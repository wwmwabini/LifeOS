export type AssistantSection =
  | 'agents'
  | 'packs'
  | 'activity'
  | 'tools'
  | 'memory'
  | 'settings';

export type AgentStatus = 'active' | 'paused' | 'draft';
export type MemoryMode = 'default' | 'custom' | 'none';
export type OptionValues = Record<string, unknown>;

export interface Agent {
  id: string;
  name: string;
  description: string;
  system_prompt: string;
  status: AgentStatus;
  /** Blank means "use the default model". */
  model: string;
  /** The API only ever returns a short hint such as "…1234". */
  openrouter_api_key: string;
  options: OptionValues;
  memory_mode: MemoryMode;
  memory: string | null;
  memory_private: boolean;
  memory_auto_recall: boolean;
  memory_auto_save: boolean;
  tools: string[];
  max_rounds: number;
  max_cost_usd: string | null;
  updated_at: string;
}

export interface AssistantSettings {
  openrouter_api_key: string;
  default_model: string;
  default_options: OptionValues;
  default_memory: string | null;
  notification_email: string;
  email_events: string[];
}

export interface OptionSpec {
  key: string;
  group: string;
  label: string;
  type: 'number' | 'integer' | 'boolean' | 'enum' | 'text' | 'list' | 'json';
  help: string;
  min: number | null;
  max: number | null;
  step: number | null;
  choices: string[];
  param: string;
}

export interface OpenRouterModel {
  id: string;
  name: string;
  context_length: number | null;
  input_price: number | null;
  output_price: number | null;
  supported_parameters: string[];
  reasoning_efforts: string[];
}

export interface ToolCategory {
  id: string;
  key: string;
  name: string;
  description: string;
  order: number;
  tool_count: number;
}

export type ToolKind = 'builtin' | 'http' | 'openrouter';

export interface JsonSchemaProperty {
  type?: string;
  description?: string;
  enum?: string[];
}

export interface ToolParameters {
  type?: 'object';
  properties?: Record<string, JsonSchemaProperty>;
  required?: string[];
}

export interface Tool {
  id: string;
  category: string;
  kind: ToolKind;
  key: string;
  name: string;
  description: string;
  parameters: ToolParameters;
  config: Record<string, unknown>;
  secret_header_names: string[];
  is_enabled: boolean;
  is_available: boolean;
}

export interface MemoryStore {
  id: string;
  name: string;
  provider: 'local' | 'mem0';
  base_url: string;
  api_key: string;
  namespace: string;
  top_k: number;
  threshold: number;
  rerank: boolean;
}

export interface MemoryItem {
  id: string;
  content: string;
}

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';

export interface RunSummary {
  id: string;
  agent: string | null;
  agent_name: string;
  task: string;
  status: RunStatus;
  error: string;
  model: string;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: string;
  created_at: string;
  finished_at: string | null;
  attempts: number;
  next_retry_at: string | null;
}

export interface RunStep {
  id: number;
  tool_key: string;
  tool_name: string;
  arguments: Record<string, unknown>;
  result: string;
  is_error: boolean;
  duration_ms: number;
}

export interface Run extends RunSummary {
  output: string;
  steps: RunStep[];
  study_packs: string[];
}

export interface PackArticle {
  id: string;
  title: string;
  url: string;
  publication: string;
  why_read: string;
  key_points: string[];
  is_done: boolean;
}

export interface PackQuestion {
  id: string;
  question: string;
  origin: 'printed' | 'suggested';
  source_title: string;
  source_url: string;
  scriptures: string;
  study_question: string | null;
  is_done: boolean;
}

export interface StudyPack {
  id: string;
  run: string | null;
  topic: string;
  overview: string;
  key_scriptures: Array<{ reference: string; reason: string }>;
  is_studied: boolean;
  study_topic: string | null;
  articles: PackArticle[];
  questions: PackQuestion[];
  created_at: string;
}

export const isLive = (run: { status: RunStatus }) =>
  run.status === 'queued' || run.status === 'running';
