import React from 'react';
import {
  BookOpen,
  LogOut,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AppModuleId, AuthUser, ThemeMode } from '../../types';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
}

interface SidebarProps {
  user: AuthUser;
  onSignOut: () => void;
  activeApp: AppModuleId;
  onSelectApp: (app: AppModuleId) => void;
  navItems?: SidebarNavItem[];
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
  actionsSlot?: React.ReactNode;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const APPS: Array<{
  id: AppModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'bible-study', label: 'Berean Study Log', icon: BookOpen },
  { id: 'ai-assistant', label: 'AI Assistant', icon: Sparkles },
];

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  onSignOut,
  activeApp,
  onSelectApp,
  navItems = [],
  activeNavId,
  onSelectNav,
  actionsSlot,
  theme,
  onToggleTheme,
}) => {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
      {/* Workspace Header */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Personal Workspace
        </div>
        <div className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 mt-0.5">
          {APPS.find((a) => a.id === activeApp)?.label}
        </div>
      </div>

      {/* Multi-App Switcher */}
      <div className="px-3 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800/80 space-y-1">
        <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Applications
        </div>
        {APPS.map((app) => {
          const Icon = app.icon;
          const isCurrent = activeApp === app.id;
          return (
            <button
              key={app.id}
              type="button"
              onClick={() => onSelectApp(app.id)}
              className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isCurrent
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{app.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active App Sub-navigation */}
      <nav
        className="flex-1 px-3 py-4 space-y-1 overflow-y-auto"
        aria-label="Application sections"
      >
        {navItems.length > 0 && (
          <div className="px-2.5 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Sections
          </div>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNavId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav?.(item.id)}
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Actions & User */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
        {actionsSlot}

        <div className="pt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-h-[40px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === 'dark' ? 'Daylight' : 'Night'}</span>
          </button>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
              {user.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {user.email}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
