import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  Hammer,
  Sun,
  Moon,
  PanelLeft,
  PanelBottom,
  PanelRight,
  Download,
  Loader2,
  MoreHorizontal,
  Settings,
  FlaskConical,
  Command,
  RotateCcw,
  Bug,
} from 'lucide-react';
import { ExecutionAction } from '@devspace/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useDebugStore } from '@/store/useDebugStore';
import { useUIStore } from '@/store/useUIStore';
import { StacklyLogo } from '@/components/brand/StacklyLogo';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { exportProjectAsZip } from '@/lib/zip';
import { cn, formatDuration } from '@/lib/utils';

export const TopBar: React.FC = () => {
  const { getActiveProject, saveStatus, closeProjectToDashboard, saveNow, resetDsaMainFile } =
    useWorkspaceStore();
  const { isRunning, runAction, stopExecution, metrics } = useExecutionStore();
  const { status: debugStatus, startDebugging } = useDebugStore();
  const {
    settings,
    toggleTheme,
    leftSidebarOpen,
    toggleLeftSidebar,
    bottomPanelOpen,
    toggleBottomPanel,
    rightPanelOpen,
    toggleRightPanel,
    setBottomPanelTab,
    setRightPanelTab,
    setCommandPaletteOpen,
    setSettingsModalOpen,
    addToast,
  } = useUIStore();

  const [exporting, setExporting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const project = getActiveProject();
  if (!project) return null;

  const triggerAction = async (action: ExecutionAction, testFilter?: string) => {
    setMenuOpen(false);
    await saveNow();
    setBottomPanelTab('terminal');
    runAction(action, project, testFilter ? { testFilter } : undefined);
  };

  const activeTestClassFilter = (() => {
    const p = project.activeFilePath;
    if (!p || !p.endsWith('Test.java')) return null;
    const match = /src\/test\/java\/(.+)\.java$/.exec(p);
    return match ? match[1].replace(/\//g, '.') : p.split('/').pop()?.replace(/\.java$/, '') ?? null;
  })();

  const handlePrimaryRun = () => {
    if (project.buildTool === 'maven') {
      void triggerAction('mvn-test');
    } else if (project.buildTool === 'gradle') {
      void triggerAction('gradle-test');
    } else {
      void triggerAction('run');
    }
  };

  const handleCompile = () => {
    if (project.buildTool === 'maven') {
      void triggerAction('mvn-compile');
    } else if (project.buildTool === 'gradle') {
      void triggerAction('gradle-build');
    } else {
      void triggerAction('compile');
    }
  };

  const handleExport = async () => {
    setMenuOpen(false);
    setExporting(true);
    try {
      await exportProjectAsZip(project);
      addToast(`Exported ${project.name}.zip`, 'success');
    } finally {
      setExporting(false);
    }
  };

  const workspaceLabel =
    project.workspace === 'dsa'
      ? 'DSA'
      : project.workspace === 'ui-testing'
        ? 'UI Testing'
        : 'API Testing';

  return (
    <header className="flex h-10 shrink-0 items-center justify-between border-b border-border-subtle bg-bg-secondary px-2.5 select-none">
      {/* Left: Brand, Project Name, Workspace, Save Status */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={closeProjectToDashboard}
          title="Back to Dashboard"
          aria-label="Stackly Dashboard"
          className="flex items-center gap-1.5 rounded-[5px] px-1.5 py-1 hover:bg-bg-hover transition-colors duration-100"
        >
          <span className="sm:hidden">
            <StacklyLogo variant="mark" size="xs" />
          </span>
          <span className="hidden sm:inline-flex">
            <StacklyLogo variant="lockup" size="xs" />
          </span>
        </button>

        <span className="text-border-strong text-xs">/</span>

        <span className="truncate text-xs font-medium text-text-primary max-w-[170px]">
          {project.name}
        </span>

        <Badge variant="default" className="hidden sm:inline-flex">
          {workspaceLabel}
        </Badge>

        <span
          data-testid="save-status"
          className="ml-1 hidden md:inline-flex items-center gap-1.5 text-[11px] text-text-muted"
        >
          {saveStatus === 'saving' && (
            <>
              <Loader2 className="h-2.5 w-2.5 animate-spin text-accent-primary" />
              <span>Saving</span>
            </>
          )}
          {saveStatus === 'saved' && (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-status-success" />
              <span>Saved</span>
            </>
          )}
          {saveStatus === 'unsaved' && (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-status-warning" />
              <span>Unsaved</span>
            </>
          )}
        </span>
      </div>

      {/* Center: Primary Execution Control & Subtle Status */}
      <div className="flex items-center gap-1.5">
        {!isRunning ? (
          <Button
            variant="primary"
            size="xs"
            onClick={handlePrimaryRun}
            data-testid="btn-run"
            title="Run (Cmd/Ctrl + Enter)"
          >
            {project.buildTool === 'javac' ? (
              <Play className="h-3 w-3 fill-current" />
            ) : (
              <FlaskConical className="h-3 w-3" />
            )}
            <span>
              {project.buildTool === 'maven'
                ? 'Run Tests'
                : project.buildTool === 'gradle'
                  ? 'Gradle Test'
                  : 'Run'}
            </span>
          </Button>
        ) : (
          <Button
            variant="danger"
            size="xs"
            onClick={stopExecution}
            data-testid="btn-stop"
            title="Stop execution"
          >
            <Square className="h-2.5 w-2.5 fill-current" />
            <span>Stop</span>
          </Button>
        )}

        {project.buildTool === 'javac' && (
          <Button
            variant="secondary"
            size="xs"
            disabled={isRunning || debugStatus !== 'idle'}
            data-testid="btn-debug"
            title="Debug with JDWP"
            onClick={async () => {
              await saveNow();
              setRightPanelTab('debug');
              startDebugging(project);
            }}
          >
            <Bug className="h-3 w-3 text-accent-primary" />
            <span className="hidden sm:inline">Debug</span>
          </Button>
        )}

        {/* Unobtrusive execution status indicator */}
        {isRunning ? (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-accent-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-primary animate-pulse" />
            Running
          </span>
        ) : metrics ? (
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-text-muted">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                metrics.exitCode === 0 ? 'bg-status-success' : 'bg-status-error'
              )}
            />
            <span>{formatDuration(metrics.durationMs)}</span>
          </span>
        ) : null}
      </div>

      {/* Right: Essential Controls + Secondary Overflow Menu */}
      <div className="flex items-center gap-0.5">
        <Button
          variant="ghost"
          size="xs"
          onClick={() => setCommandPaletteOpen(true)}
          title="Command Palette (Cmd/Ctrl + Shift + P)"
          className="hidden lg:inline-flex text-text-muted mr-0.5"
        >
          <Command className="h-3 w-3" />
          <span className="font-mono text-[10px]">⌘K</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={handleExport}
          disabled={exporting}
          title="Export project as ZIP"
          aria-label="Export project as ZIP"
        >
          <Download className="h-3.5 w-3.5" />
        </Button>

        <div className="mx-1 h-3.5 w-px bg-border-subtle" />

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleLeftSidebar}
          className={leftSidebarOpen ? 'text-text-primary bg-bg-hover/70' : 'text-text-muted'}
          title="Toggle Sidebar"
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleBottomPanel}
          className={bottomPanelOpen ? 'text-text-primary bg-bg-hover/70' : 'text-text-muted'}
          title="Toggle Terminal Panel"
        >
          <PanelBottom className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleRightPanel}
          className={rightPanelOpen ? 'text-text-primary bg-bg-hover/70' : 'text-text-muted'}
          title="Toggle Utility Panel"
        >
          <PanelRight className="h-3.5 w-3.5" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          title={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
          aria-label="Toggle theme"
        >
          {settings.theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </Button>

        {/* Secondary Actions Menu */}
        <div className="relative" ref={menuRef}>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen((o) => !o)}
            title="More actions"
            aria-label="More actions"
          >
            <MoreHorizontal className="h-3.5 w-3.5" />
          </Button>

          {menuOpen && (
            <div className="animate-stackly-dropdown absolute right-0 top-8 z-40 w-44 rounded-md border border-border-default bg-bg-elevated p-1 shadow-xl">
              <button
                onClick={handleCompile}
                disabled={isRunning}
                data-testid="btn-compile"
                className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-xs text-text-primary hover:bg-bg-hover disabled:opacity-40"
              >
                <Hammer className="h-3.5 w-3.5 text-text-secondary" />
                <span>
                  {project.buildTool === 'maven'
                    ? 'mvn compile'
                    : project.buildTool === 'gradle'
                      ? 'gradle build'
                      : 'Compile only'}
                </span>
              </button>

              {project.buildTool === 'maven' && (
                <>
                  <button
                    onClick={() => void triggerAction('mvn-clean')}
                    disabled={isRunning}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-xs text-text-primary hover:bg-bg-hover disabled:opacity-40"
                  >
                    <Hammer className="h-3.5 w-3.5 text-text-secondary" />
                    <span>mvn clean</span>
                  </button>
                  <button
                    onClick={() => void triggerAction('mvn-clean-test')}
                    disabled={isRunning}
                    className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-xs text-text-primary hover:bg-bg-hover disabled:opacity-40"
                  >
                    <FlaskConical className="h-3.5 w-3.5 text-text-secondary" />
                    <span>mvn clean test</span>
                  </button>
                </>
              )}

              {activeTestClassFilter && project.buildTool !== 'javac' && (
                <button
                  onClick={() =>
                    void triggerAction(
                      project.buildTool === 'gradle' ? 'gradle-test' : 'mvn-test',
                      activeTestClassFilter
                    )
                  }
                  disabled={isRunning}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-xs text-accent-primary hover:bg-bg-hover disabled:opacity-40"
                >
                  <FlaskConical className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Run {activeTestClassFilter.split('.').pop()}</span>
                </button>
              )}

              {project.workspace === 'dsa' && (
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    resetDsaMainFile();
                    addToast('Reset Main.java to clean template', 'info');
                  }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-xs text-text-primary hover:bg-bg-hover"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-text-secondary" />
                  <span>Reset Main.java</span>
                </button>
              )}

              <div className="my-1 h-px bg-border-subtle" />

              <button
                onClick={() => {
                  setMenuOpen(false);
                  setSettingsModalOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-[4px] px-2.5 py-1.5 text-left text-xs text-text-primary hover:bg-bg-hover"
              >
                <Settings className="h-3.5 w-3.5 text-text-secondary" />
                <span>Settings</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
