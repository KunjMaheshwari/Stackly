import React, { useEffect } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore } from '@/store/useUIStore';
import { TopBar } from './TopBar';
import { LeftSidebar } from './LeftSidebar';
import { EditorPane } from './EditorPane';
import { BottomPanel } from './BottomPanel';
import { RightPanel } from './RightPanel';
import { CommandPalette } from './CommandPalette';
import { DevToolsModal } from '@/components/tools/DevToolsModal';
import { NewProjectDialog } from '@/components/dashboard/NewProjectDialog';

export const IDELayout: React.FC = () => {
  const { getActiveProject, saveNow, createProject } = useWorkspaceStore();
  const { runAction, isRunning } = useExecutionStore();
  const {
    leftSidebarOpen,
    bottomPanelOpen,
    rightPanelOpen,
    setCommandPaletteOpen,
    setQuickOpenOpen,
    setLeftSidebarTab,
    setBottomPanelTab,
    newProjectWorkspace,
    setNewProjectWorkspace,
    addToast,
  } = useUIStore();

  const project = getActiveProject();

  // Global IDE keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;

      // Cmd/Ctrl + S: Save
      if (e.key.toLowerCase() === 's' && !e.shiftKey) {
        e.preventDefault();
        void saveNow().then(() => addToast('Saved', 'success'));
        return;
      }

      // Cmd/Ctrl + Enter: Run
      if (e.key === 'Enter' && project && !isRunning) {
        e.preventDefault();
        void saveNow();
        setBottomPanelTab('terminal');
        const action =
          project.buildTool === 'maven'
            ? 'mvn-test'
            : project.buildTool === 'gradle'
              ? 'gradle-test'
              : 'run';
        runAction(action, project);
        return;
      }

      // Cmd/Ctrl + Shift + P or Cmd/Ctrl + K: Command Palette
      if ((e.key.toLowerCase() === 'p' && e.shiftKey) || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickOpenOpen(false);
        setCommandPaletteOpen(true);
        return;
      }

      // Cmd/Ctrl + P: Quick File Navigation
      if (e.key.toLowerCase() === 'p' && !e.shiftKey) {
        e.preventDefault();
        setCommandPaletteOpen(false);
        setQuickOpenOpen(true);
        return;
      }

      // Cmd/Ctrl + Shift + F: Search across files
      if (e.key.toLowerCase() === 'f' && e.shiftKey) {
        e.preventDefault();
        setLeftSidebarTab('search');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, isRunning]);

  if (!project) return null;

  return (
    <div className="animate-stackly-view flex h-screen w-screen flex-col overflow-hidden bg-bg-primary text-text-primary">
      <TopBar />

      <div className="flex-1 min-h-0 overflow-hidden">
        <PanelGroup direction="horizontal" autoSaveId="devspace-ide-v2-horizontal">
          {leftSidebarOpen && (
            <>
              <Panel defaultSize={18} minSize={13} maxSize={32}>
                <LeftSidebar />
              </Panel>
              <PanelResizeHandle className="w-[1px] bg-border-subtle hover:w-[2px]" />
            </>
          )}

          <Panel defaultSize={rightPanelOpen ? 62 : 82} minSize={35}>
            <PanelGroup direction="vertical" autoSaveId="devspace-ide-v2-vertical">
              <Panel defaultSize={bottomPanelOpen ? 72 : 100} minSize={28}>
                <EditorPane />
              </Panel>

              {bottomPanelOpen && (
                <>
                  <PanelResizeHandle className="h-[1px] bg-border-subtle hover:h-[2px]" />
                  <Panel defaultSize={28} minSize={14} maxSize={65}>
                    <BottomPanel />
                  </Panel>
                </>
              )}
            </PanelGroup>
          </Panel>

          {rightPanelOpen && (
            <>
              <PanelResizeHandle className="w-[1px] bg-border-subtle hover:w-[2px]" />
              <Panel defaultSize={20} minSize={15} maxSize={34}>
                <RightPanel />
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>

      <CommandPalette />
      <DevToolsModal />

      {newProjectWorkspace && (
        <NewProjectDialog
          open={Boolean(newProjectWorkspace)}
          workspace={newProjectWorkspace}
          onClose={() => setNewProjectWorkspace(null)}
          onCreate={async (templateId, name) => {
            await createProject(templateId, name);
            addToast(`Created "${name}"`, 'success');
          }}
        />
      )}
    </div>
  );
};
