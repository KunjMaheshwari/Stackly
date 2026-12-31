import React, { useEffect } from 'react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore } from '@/store/useUIStore';
import { useToolsStore } from '@/store/useToolsStore';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { IDELayout } from '@/components/ide/IDELayout';
import { SettingsModal } from '@/components/ide/SettingsModal';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { StacklyLogo } from '@/components/brand/StacklyLogo';

export const App: React.FC = () => {
  const { activeProjectId, hydrated, hydrate } = useWorkspaceStore();
  const { checkHealth } = useExecutionStore();
  const { hydrateSettings } = useUIStore();
  const { hydrateSnippets } = useToolsStore();

  useEffect(() => {
    void Promise.all([hydrate(), hydrateSettings(), hydrateSnippets(), checkHealth()]);
  }, []);

  if (!hydrated) {
    return (
      <div
        data-testid="stackly-loading-screen"
        className="flex h-screen flex-col items-center justify-center gap-4 bg-bg-primary px-6"
      >
        <StacklyLogo variant="full" size="md" showTagline className="items-center text-center" />
        <div className="h-0.5 w-36 overflow-hidden rounded-full bg-border-default">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-accent-primary" />
        </div>
      </div>
    );
  }

  return (
    <>
      {activeProjectId ? <IDELayout /> : <Dashboard />}
      <SettingsModal />
      <ToastContainer />
    </>
  );
};

export default App;
