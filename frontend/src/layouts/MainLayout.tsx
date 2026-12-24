import React, { useState } from 'react';
import { BookOpen, Sparkles, X } from 'lucide-react';
import { Header } from '../components/common/Header';
import { Sidebar, SidebarNavItem } from '../components/common/Sidebar';
import { useAuth } from '../hooks/useAuth';
import { AppModuleId } from '../types';

export interface MobileTabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface MainLayoutProps {
  activeApp: AppModuleId;
  onSelectApp: (app: AppModuleId) => void;
  sidebarNavItems?: SidebarNavItem[];
  activeNavId?: string;
  onSelectNav?: (id: string) => void;
  sidebarActionsSlot?: React.ReactNode;
  mobileTabs?: MobileTabItem[];
  mobileQuickActionLabel?: string;
  onMobileQuickAction?: () => void;
  children: React.ReactNode;
}

const APP_CHOICES: Array<{
  id: AppModuleId;
  name: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'bible-study',
    name: 'Berean Study Log',
    description: 'Daily reading, 4 reflections, study topics, timetable & 66-book progress.',
    icon: BookOpen,
  },
  {
    id: 'ai-assistant',
    name: 'AI Assistant',
    description: 'Create custom agents with workspace tools, OpenRouter models, and parameters.',
    icon: Sparkles,
  },
];

export const MainLayout: React.FC<MainLayoutProps> = ({
  activeApp,
  onSelectApp,
  sidebarNavItems = [],
  activeNavId,
  onSelectNav,
  sidebarActionsSlot,
  mobileTabs = [],
  mobileQuickActionLabel,
  onMobileQuickAction,
  children,
}) => {
  const { user, signOut, theme, toggleTheme } = useAuth();
  const [isAppSwitcherOpen, setIsAppSwitcherOpen] = useState(false);

  if (!user) return null;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        user={user}
        onSignOut={signOut}
        activeApp={activeApp}
        onSelectApp={onSelectApp}
        navItems={sidebarNavItems}
        activeNavId={activeNavId}
        onSelectNav={onSelectNav}
        actionsSlot={sidebarActionsSlot}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <Header
        activeApp={activeApp}
        onOpenAppSwitcher={() => setIsAppSwitcherOpen(true)}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignOut={signOut}
        quickActionLabel={mobileQuickActionLabel}
        onQuickAction={onMobileQuickAction}
      />

      <main className="flex-1 min-w-0 pb-20 lg:pb-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Thumb-Zone Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        {mobileTabs.length > 0 ? (
          <div
            className="grid h-14 items-center"
            style={{ gridTemplateColumns: `repeat(${mobileTabs.length}, minmax(0, 1fr))` }}
          >
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeNavId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectNav?.(tab.id)}
                  className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors relative ${
                    isActive
                      ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  <div className="relative">
                    <Icon className="w-5 h-5" />
                    {typeof tab.badgeCount === 'number' && tab.badgeCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 font-mono-tabular text-[10px] font-semibold text-indigo-700 dark:text-indigo-400">
                        {tab.badgeCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] leading-tight whitespace-nowrap">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 h-14 items-center">
            {APP_CHOICES.map((app) => {
              const Icon = app.icon;
              const isActive = activeApp === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => onSelectApp(app.id)}
                  className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? 'text-indigo-700 dark:text-indigo-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400 font-medium'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] leading-tight whitespace-nowrap truncate max-w-[90px]">
                    {app.id === 'bible-study' ? 'Bible Study' : app.name}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {/* Mobile App Switcher Bottom Sheet */}
      {isAppSwitcherOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex items-end justify-center bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Switch application"
        >
          <div className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl pb-safe">
            <div className="pt-3 pb-1 flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            </div>
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Switch Application
              </span>
              <button
                type="button"
                onClick={() => setIsAppSwitcherOpen(false)}
                aria-label="Close app switcher"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-2">
              {APP_CHOICES.map((app) => {
                const Icon = app.icon;
                const isActive = activeApp === app.id;
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      onSelectApp(app.id);
                      setIsAppSwitcherOpen(false);
                    }}
                    className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-start gap-3.5 ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-indigo-700 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {app.name}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {app.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
