export interface AuthUser {
  name: string;
  email: string;
  signedInAt: string;
}

export type ThemeMode = 'light' | 'dark';
export type ViewLayoutMode = 'grid' | 'list';

export type AppModuleId = 'bible-study' | 'ai-assistant';
