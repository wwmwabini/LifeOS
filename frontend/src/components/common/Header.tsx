import React from 'react';
import {
  BookOpen,
  ChevronDown,
  LogOut,
  Moon,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react';
import { AppModuleId, ThemeMode } from '../../types';

interface HeaderProps {
  activeApp: AppModuleId;
  onOpenAppSwitcher: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSignOut: () => void;
  quickActionLabel?: string;
  onQuickAction?: () => void;
}

const APP_TITLES: Record<AppModuleId, { label: string; icon: React.ComponentType<{ className?: string }> }> = {
  'bible-study': { label: 'Berean Study Log', icon: BookOpen },
  'ai-assistant': { label: 'AI Assistant', icon: Sparkles },
};

export const Header: React.FC<HeaderProps> = ({
  activeApp,
  onOpenAppSwitcher,
  theme,
  onToggleTheme,
  onSignOut,
  quickActionLabel,
  onQuickAction,
}) => {
  const current = APP_TITLES[activeApp];
  const Icon = current.icon;

  return (
    <header className="lg:hidden sticky top-0 z-30 h-12 px-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
      <button
        type="button"
        onClick={onOpenAppSwitcher}
        className="min-h-[44px] -ml-1.5 px-2 rounded-xl flex items-center gap-2 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-w-0"
      >
        <span className="w-6 h-6 rounded-md bg-indigo-700 dark:bg-indigo-600 text-white flex items-center justify-center shrink-0">
          <Icon className="w-3.5 h-3.5" />
        </span>
        <span className="font-display text-sm font-semibold tracking-tight truncate">
          {current.label}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      </button>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          className="min-h-[44px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300"
        >
          <LogOut className="w-4 h-4" />
        </button>
        {onQuickAction && quickActionLabel && (
          <button
            type="button"
            onClick={onQuickAction}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-indigo-700 dark:bg-indigo-600 text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{quickActionLabel}</span>
          </button>
        )}
      </div>
    </header>
  );
};
