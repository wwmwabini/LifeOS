import React, { useState } from 'react';
import {
  Activity,
  BookOpenCheck,
  Bot,
  Brain,
  Loader2,
  Settings,
  Wrench,
} from 'lucide-react';
import { SidebarNavItem } from '../../../components/common/Sidebar';
import { MainLayout } from '../../../layouts/MainLayout';
import { AppModuleId } from '../../../types';
import { RunView } from '../components/RunView';
import { ChatDialog } from '../components/ChatDialog';
import { ErrorNote } from '../components/ui';
import { useAssistant } from '../hooks/useAssistant';
import { AssistantSection, isLive } from '../types';
import { ActivitySection } from './ActivitySection';
import { AgentsSection } from './AgentsSection';
import { MemorySection } from './MemorySection';
import { PacksSection } from './PacksSection';
import { SettingsSection } from './SettingsSection';
import { ToolsSection } from './ToolsSection';

interface AiAssistantPageProps {
  activeApp: AppModuleId;
  onSelectApp: (app: AppModuleId) => void;
}

export const AiAssistantPage: React.FC<AiAssistantPageProps> = ({
  activeApp,
  onSelectApp,
}) => {
  const { data, error, perform, refresh } = useAssistant();
  const initialPackId = new URLSearchParams(window.location.search).get('pack');
  const [section, setSection] = useState<AssistantSection>(initialPackId ? 'packs' : 'agents');
  const [runId, setRunId] = useState<string | null>(null);
  const [packId, setPackId] = useState<string | null>(initialPackId);

  const navItems: SidebarNavItem[] = [
    { id: 'agents', label: 'Agents', icon: Bot },
    {
      id: 'packs',
      label: 'Study Packs',
      icon: BookOpenCheck,
      count: data?.packs.filter((p) => !p.is_studied).length,
    },
    {
      id: 'activity',
      label: 'Activity',
      icon: Activity,
      count: data?.runs.filter(isLive).length,
    },
    { id: 'tools', label: 'Tools', icon: Wrench },
    { id: 'memory', label: 'Memory', icon: Brain },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const navigate = (id: string) => {
    setPackId(null);
    setSection(id as AssistantSection);
  };

  return (
    <MainLayout
      activeApp={activeApp}
      onSelectApp={onSelectApp}
      sidebarNavItems={navItems}
      activeNavId={section}
      onSelectNav={navigate}
      mobileTabs={navItems.map(({ id, label, icon, count }) => ({
        id,
        label: id === 'packs' ? 'Packs' : label,
        icon,
        badgeCount: count,
      }))}
    >
      {error && (
        <div className="mb-4">
          <ErrorNote message={error} />
        </div>
      )}
      {!data ? (
        !error && (
          <div className="py-24 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600 dark:text-indigo-400" />
          </div>
        )
      ) : (
        <>
          {new URLSearchParams(window.location.search).get('chat') && (() => {
            const chatAgent = data.agents.find((agent) => agent.id === new URLSearchParams(window.location.search).get('chat'));
            return chatAgent ? <ChatDialog fullPage agent={chatAgent} onClose={() => { window.history.replaceState({}, '', '/ai-assistant'); setSection('agents'); }} /> : null;
          })()}
          {!new URLSearchParams(window.location.search).get('chat') && <>
          {section === 'agents' && (
            <AgentsSection
              data={data}
              perform={perform}
              onNavigate={navigate}
              onRunStarted={(id) => {
                setRunId(id);
                refresh().catch(() => undefined);
              }}
            />
          )}
          {section === 'packs' && (
            <PacksSection
              packs={data.packs}
              perform={perform}
              openId={packId}
              onOpen={setPackId}
            />
          )}
          {section === 'activity' && (
            <ActivitySection runs={data.runs} perform={perform} onOpen={setRunId} />
          )}
          {section === 'tools' && <ToolsSection data={data} perform={perform} />}
          {section === 'memory' && <MemorySection data={data} perform={perform} />}
          {section === 'settings' && <SettingsSection data={data} perform={perform} />}
          </>}
        </>
      )}
      {runId && (
        <RunView
          runId={runId}
          onClose={() => setRunId(null)}
          onOpenPack={async (id) => {
            await perform(async () => undefined);
            setRunId(null);
            setPackId(id);
            setSection('packs');
          }}
        />
      )}
    </MainLayout>
  );
};
