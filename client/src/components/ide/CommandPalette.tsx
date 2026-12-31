import React, { useEffect, useMemo, useState } from 'react';
import { FileCode2, Command, Search } from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore } from '@/store/useUIStore';
import { cn } from '@/lib/utils';

interface PaletteItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  isRecent?: boolean;
  score: number;
  action: () => void;
}

function fuzzyScore(text: string, query: string): number {
  if (!query) return 1;
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  if (t.includes(q)) return 100 - t.indexOf(q);
  let qi = 0;
  let score = 0;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      score += 5;
      qi++;
    }
  }
  return qi === q.length ? score : 0;
}

export const CommandPalette: React.FC = () => {
  const {
    getActiveProject,
    setActiveFile,
    saveNow,
    closeProjectToDashboard,
    createProject,
    resetDsaMainFile,
  } = useWorkspaceStore();
  const { runAction, stopExecution, clearOutput, isRunning } = useExecutionStore();
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    quickOpenOpen,
    setQuickOpenOpen,
    toggleTheme,
    toggleLeftSidebar,
    toggleBottomPanel,
    toggleRightPanel,
    toggleSplitEditor,
    setActiveDevTool,
    setLeftSidebarTab,
    setSettingsModalOpen,
    setNewProjectWorkspace,
    updateSettings,
    settings,
    recentCommandIds,
    recordCommandUsage,
    addToast,
  } = useUIStore();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const project = getActiveProject();
  const isOpen = commandPaletteOpen || quickOpenOpen;

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen, quickOpenOpen]);

  const commands = useMemo<Array<Omit<PaletteItem, 'score' | 'isRecent'>>>(() => {
    if (!project) return [];
    return [
      {
        id: 'run',
        category: 'Execution',
        label: project.buildTool === 'maven' ? 'Run Current Project (mvn test)' : 'Run Current Project',
        shortcut: '⌘↵',
        action: () =>
          runAction(
            project.buildTool === 'maven'
              ? 'mvn-test'
              : project.buildTool === 'gradle'
                ? 'gradle-test'
                : 'run',
            project
          ),
      },
      ...(project.buildTool !== 'javac' && project.activeFilePath?.endsWith('Test.java')
        ? [
            {
              id: 'run-current-test',
              category: 'Execution',
              label: `Run Current Test (${project.activeFilePath.split('/').pop()?.replace('.java', '')})`,
              action: () => {
                const match = /src\/test\/java\/(.+)\.java$/.exec(project.activeFilePath || '');
                const filter = match
                  ? match[1].replace(/\//g, '.')
                  : project.activeFilePath?.split('/').pop()?.replace('.java', '');
                runAction(
                  project.buildTool === 'gradle' ? 'gradle-test' : 'mvn-test',
                  project,
                  filter ? { testFilter: filter } : undefined
                );
              },
            },
          ]
        : []),
      {
        id: 'compile',
        category: 'Execution',
        label: project.buildTool === 'maven' ? 'Compile Maven Project' : 'Compile Java Project',
        action: () =>
          runAction(
            project.buildTool === 'maven'
              ? 'mvn-compile'
              : project.buildTool === 'gradle'
                ? 'gradle-build'
                : 'compile',
            project
          ),
      },
      ...(isRunning
        ? [
            {
              id: 'stop',
              category: 'Execution',
              label: 'Stop Execution',
              action: () => stopExecution(),
            },
          ]
        : []),
      {
        id: 'open-file',
        category: 'Files',
        label: 'Open File...',
        shortcut: '⌘P',
        action: () => {
          setCommandPaletteOpen(false);
          setQuickOpenOpen(true);
        },
      },
      {
        id: 'create-file',
        category: 'Files',
        label: 'Create File',
        action: () => {
          setLeftSidebarTab('explorer');
          setTimeout(() => {
            document.querySelector<HTMLButtonElement>('[data-testid="btn-new-file"]')?.click();
          }, 30);
        },
      },
      {
        id: 'create-folder',
        category: 'Files',
        label: 'Create Folder',
        action: () => {
          setLeftSidebarTab('explorer');
          setTimeout(() => {
            document.querySelector<HTMLButtonElement>('[data-testid="btn-new-folder"]')?.click();
          }, 30);
        },
      },
      {
        id: 'format',
        category: 'Editor',
        label: 'Format Document',
        action: () => window.dispatchEvent(new CustomEvent('devspace:format-document')),
      },
      {
        id: 'organize-imports',
        category: 'Editor',
        label: 'Organize Java Imports',
        action: () => window.dispatchEvent(new CustomEvent('devspace:organize-imports')),
      },
      ...(project.workspace === 'dsa'
        ? [
            {
              id: 'reset-dsa',
              category: 'DSA',
              label: 'Reset DSA Main.java (Keep Saved Projects)',
              action: () => {
                resetDsaMainFile();
                addToast('Reset Main.java to clean template', 'info');
              },
            },
          ]
        : []),
      {
        id: 'split-editor',
        category: 'Editor',
        label: 'Toggle Split Editor',
        action: () => toggleSplitEditor(),
      },
      {
        id: 'save',
        category: 'Files',
        label: 'Save Project',
        shortcut: '⌘S',
        action: () => void saveNow().then(() => addToast('Saved', 'success')),
      },
      {
        id: 'toggle-terminal',
        category: 'View',
        label: 'Toggle Terminal',
        action: () => toggleBottomPanel(),
      },
      {
        id: 'toggle-explorer',
        category: 'View',
        label: 'Toggle Explorer Sidebar',
        action: () => toggleLeftSidebar(),
      },
      {
        id: 'toggle-right',
        category: 'View',
        label: 'Toggle Utility Panel (Notes / Timer)',
        action: () => toggleRightPanel(),
      },
      {
        id: 'clear',
        category: 'View',
        label: 'Clear Terminal & Output',
        action: () => clearOutput(),
      },
      {
        id: 'search',
        category: 'View',
        label: 'Search Across Project Files',
        shortcut: '⌘⇧F',
        action: () => setLeftSidebarTab('search'),
      },
      {
        id: 'ws-dsa',
        category: 'Workspaces',
        label: 'New DSA Project',
        action: () => setNewProjectWorkspace('dsa'),
      },
      {
        id: 'ws-selenium',
        category: 'Workspaces',
        label: 'New Selenium Project',
        action: () =>
          void createProject('selenium-maven', 'SeleniumFramework').then(() =>
            addToast('Created SeleniumFramework', 'success')
          ),
      },
      {
        id: 'ws-playwright',
        category: 'Workspaces',
        label: 'New Playwright Project',
        action: () =>
          void createProject('playwright-maven', 'PlaywrightFramework').then(() =>
            addToast('Created PlaywrightFramework', 'success')
          ),
      },
      {
        id: 'ws-restassured',
        category: 'Workspaces',
        label: 'New REST Assured Project',
        action: () =>
          void createProject('restassured-maven', 'APIAutomationFramework').then(() =>
            addToast('Created APIAutomationFramework', 'success')
          ),
      },
      {
        id: 'dashboard',
        category: 'Workspaces',
        label: 'Switch Workspace (Dashboard)',
        action: () => closeProjectToDashboard(),
      },
      {
        id: 'tool-json',
        category: 'Tools',
        label: 'Open JSON Formatter',
        action: () => setActiveDevTool('json'),
      },
      {
        id: 'tool-regex',
        category: 'Tools',
        label: 'Open Regex Tester',
        action: () => setActiveDevTool('regex'),
      },
      {
        id: 'tool-api',
        category: 'Tools',
        label: 'Open API Tester',
        action: () => setActiveDevTool('api'),
      },
      {
        id: 'tool-md',
        category: 'Tools',
        label: 'Open Markdown Preview',
        action: () => setActiveDevTool('markdown'),
      },
      {
        id: 'theme',
        category: 'Preferences',
        label: 'Switch Theme (Dark / Light)',
        action: () => toggleTheme(),
      },
      {
        id: 'settings',
        category: 'Preferences',
        label: 'Open Settings',
        action: () => setSettingsModalOpen(true),
      },
      {
        id: 'vim',
        category: 'Preferences',
        label: settings.vimMode ? 'Disable Vim Mode' : 'Enable Vim Mode',
        action: () => updateSettings({ vimMode: !settings.vimMode }),
      },
    ];
  }, [project, isRunning, settings.vimMode]);

  const visibleItems = useMemo<PaletteItem[]>(() => {
    if (!project) return [];
    const q = query.trim();

    if (quickOpenOpen) {
      return project.files
        .map((f) => ({
          id: `file:${f.path}`,
          category: 'Files',
          label: f.path,
          score: fuzzyScore(f.path, q),
          action: () => setActiveFile(f.path),
        }))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score);
    }

    const scored = commands
      .map((cmd) => {
        const recentBoost = !q && recentCommandIds.includes(cmd.id) ? 500 - recentCommandIds.indexOf(cmd.id) * 10 : 0;
        const score = fuzzyScore(`${cmd.category} ${cmd.label}`, q);
        return {
          ...cmd,
          isRecent: !q && recentCommandIds.includes(cmd.id),
          score: score > 0 ? score + recentBoost : 0,
        };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored;
  }, [project, query, quickOpenOpen, commands, recentCommandIds]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, quickOpenOpen]);

  const close = () => {
    setCommandPaletteOpen(false);
    setQuickOpenOpen(false);
  };

  const executeItem = (item: (typeof visibleItems)[number]) => {
    if (!quickOpenOpen) {
      recordCommandUsage(item.id);
    }
    if (item.id !== 'open-file') {
      close();
    }
    item.action();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, Math.max(0, visibleItems.length - 1)));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && visibleItems[selectedIndex]) {
        e.preventDefault();
        executeItem(visibleItems[selectedIndex]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, visibleItems, selectedIndex]);

  if (!isOpen || !project) return null;

  return (
    <div
      className="animate-stackly-overlay fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-16 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="animate-stackly-modal w-full max-w-lg rounded-lg border border-border-default bg-bg-elevated shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 border-b border-border-subtle px-3 py-2.5">
          {quickOpenOpen ? (
            <Search className="h-3.5 w-3.5 text-text-muted shrink-0" />
          ) : (
            <Command className="h-3.5 w-3.5 text-accent-primary shrink-0" />
          )}
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              quickOpenOpen ? 'Go to file in project...' : 'Type a command...'
            }
            autoFocus
            className="flex-1 bg-transparent text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <kbd>ESC</kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1">
          {visibleItems.length === 0 ? (
            <p className="py-6 text-center text-xs text-text-muted">No matching results.</p>
          ) : (
            visibleItems.map((item, idx) => {
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => executeItem(item)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-xs transition-colors duration-75',
                    selected
                      ? 'bg-accent-subtle text-text-primary'
                      : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                  )}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {quickOpenOpen ? (
                      <FileCode2 className="h-3.5 w-3.5 text-accent-primary shrink-0" />
                    ) : (
                      <span className="w-16 shrink-0 text-[10px] font-medium uppercase tracking-wider text-text-muted">
                        {item.isRecent ? 'Recent' : item.category}
                      </span>
                    )}
                    <span className={cn('truncate', quickOpenOpen && 'font-mono')}>
                      {item.label}
                    </span>
                  </div>
                  {item.shortcut ? <kbd>{item.shortcut}</kbd> : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
