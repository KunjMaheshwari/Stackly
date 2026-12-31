import React, { useEffect } from 'react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore } from '@/store/useUIStore';
import { useToolsStore } from '@/store/useToolsStore';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { IDELayout } from '@/components/ide/IDELayout';
import { SettingsModal } from '@/components/ide/SettingsModal';
import { ToastContainer } from '@/components/ui/ToastContainer';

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
      <div className="flex h-screen items-center justify-center bg-bg-primary font-mono text-xs text-text-muted">
        Initializing DevSpace...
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
