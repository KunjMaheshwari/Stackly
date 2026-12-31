import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Project, WorkspaceType } from '@devspace/shared';
import {
  Braces,
  MousePointerClick,
  Code2,
  Plus,
  Trash2,
  Upload,
  Sun,
  Moon,
  Settings,
  ArrowUpRight,
  FolderOpen,
  Pencil,
  Copy,
  Search,
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useUIStore } from '@/store/useUIStore';
import { StacklyLogo } from '@/components/brand/StacklyLogo';
import { STACKLY_BRAND } from '@/config/brand';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Dialog } from '@/components/ui/Dialog';
import { NewProjectDialog } from './NewProjectDialog';
import { cn, formatRelativeTime } from '@/lib/utils';
import { importProjectFromZip } from '@/lib/zip';

interface WorkspaceMeta {
  id: WorkspaceType;
  title: string;
  description: string;
  icon: React.ReactNode;
}

const WORKSPACES: WorkspaceMeta[] = [
  {
    id: 'dsa',
    title: 'DSA',
    description: 'Solve. Analyze. Optimize.',
    icon: <Code2 className="h-4 w-4 text-accent-primary" />,
  },
  {
    id: 'ui-testing',
    title: 'UI Testing',
    description: 'Build reliable browser automation.',
    icon: <MousePointerClick className="h-4 w-4 text-accent-primary" />,
  },
  {
    id: 'api-testing',
    title: 'API Testing',
    description: 'Design and validate API tests.',
    icon: <Braces className="h-4 w-4 text-accent-primary" />,
  },
];

const WORKSPACE_LABELS: Record<WorkspaceType, string> = {
  dsa: 'DSA',
  'ui-testing': 'UI Testing',
  'api-testing': 'API Testing',
};

export const Dashboard: React.FC = () => {
  const {
    projects,
    createProject,
    openProject,
    renameProject,
    duplicateProject,
    deleteProject,
    importProject,
  } = useWorkspaceStore();
  const { health } = useExecutionStore();
  const {
    settings,
    toggleTheme,
    setSettingsModalOpen,
    newProjectWorkspace,
    setNewProjectWorkspace,
    addToast,
  } = useUIStore();

  const [importError, setImportError] = useState<string | null>(null);
  const [workspaceFilter, setWorkspaceFilter] = useState<'all' | WorkspaceType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteProject, setConfirmDeleteProject] = useState<Project | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setNewProjectWorkspace(settings.defaultWorkspace || 'dsa');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settings.defaultWorkspace, setNewProjectWorkspace]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((p) => {
      if (workspaceFilter !== 'all' && p.workspace !== workspaceFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [projects, workspaceFilter, searchQuery]);

  const handleImportZip = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const imported = await importProjectFromZip(file);
      await importProject(imported);
      addToast(`Imported "${imported.name}"`, 'success');
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to import ZIP');
    } finally {
      e.target.value = '';
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (renameValue.trim()) {
      await renameProject(id, renameValue.trim());
      addToast('Project renamed', 'success');
    }
    setRenamingId(null);
  };

  return (
    <div className="animate-stackly-view min-h-screen bg-bg-primary text-text-primary flex flex-col">
      {/* Minimal Top Bar */}
      <header className="border-b border-border-subtle bg-bg-secondary">
        <div className="mx-auto flex h-11 max-w-5xl items-center justify-between px-5">
          <div className="flex items-center gap-5">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                setWorkspaceFilter('all');
                setSearchQuery('');
              }}
              aria-label="Stackly Dashboard"
              className="flex items-center rounded-[5px] py-0.5 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-primary"
            >
              <StacklyLogo variant="lockup" size="sm" />
            </a>

            <nav aria-label="Workspaces" className="hidden sm:flex items-center gap-1">
              {WORKSPACES.map((ws) => (
                <button
                  key={ws.id}
                  onClick={() => setNewProjectWorkspace(ws.id)}
                  className="rounded-[5px] px-2 py-1 text-[11px] font-medium text-text-secondary hover:bg-bg-hover hover:text-text-primary transition-colors duration-100"
                >
                  {ws.title}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1.5">
            <span
              className="hidden md:inline-flex items-center gap-1.5 rounded-[4px] border border-border-subtle bg-bg-panel px-2 py-0.5 text-[10px] font-mono text-text-secondary"
              title="Execution runtime status"
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health ? 'bg-status-success' : 'bg-status-warning'
                }`}
              />
              {health
                ? health.capabilities.activeMode === 'docker'
                  ? 'Docker • JDK 21'
                  : 'Local • JDK 21'
                : 'Offline'}
            </span>

            <input
              ref={fileInputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={handleImportZip}
            />
            <Button
              variant="ghost"
              size="xs"
              onClick={() => fileInputRef.current?.click()}
              title="Import project ZIP"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Import</span>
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

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSettingsModalOpen(true)}
              title="Settings"
              aria-label="Open settings"
            >
              <Settings className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="space-y-1.5">
            <StacklyLogo variant="full" size="md" />
            <p className="text-xs text-text-secondary">
              {STACKLY_BRAND.tagline}
            </p>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-text-muted">
            <span>New project</span>
            <kbd>⌘N</kbd>
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            aria-live="assertive"
            className="rounded-md border border-status-error/30 bg-status-error/10 px-3 py-2 text-xs text-status-error"
          >
            {importError}
          </div>
        )}

        {/* Three Compact Workspace Cards */}
        <section aria-label="Engineering Workspaces">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {WORKSPACES.map((ws) => {
              const wsProjects = projects.filter((p) => p.workspace === ws.id);
              const lastProject = wsProjects[0];

              return (
                <div
                  key={ws.id}
                  data-testid={`workspace-card-${ws.id}`}
                  className="group flex flex-col justify-between rounded-md border border-border-default bg-bg-secondary p-4 transition-[border-color,background-color,transform] duration-150 ease-out hover:-translate-y-[1px] hover:border-accent-primary/45 hover:bg-bg-panel"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-border-default bg-bg-primary">
                          {ws.icon}
                        </div>
                        <h2 className="text-xs font-semibold text-text-primary">
                          {ws.title}
                        </h2>
                      </div>
                      <span className="font-mono text-[10px] text-text-muted">
                        {wsProjects.length} {wsProjects.length === 1 ? 'project' : 'projects'}
                      </span>
                    </div>

                    <p className="mt-2.5 text-xs text-text-secondary">
                      {ws.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-border-subtle flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {lastProject ? (
                        <button
                          onClick={() => openProject(lastProject.id)}
                          className="flex items-center gap-1 max-w-full text-[11px] text-text-secondary hover:text-text-primary transition-colors"
                          title={`Open ${lastProject.name}`}
                        >
                          <FolderOpen className="h-3 w-3 shrink-0 text-text-muted" />
                          <span className="truncate">{lastProject.name}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-text-muted">No projects yet</span>
                      )}
                    </div>

                    <Button
                      variant="secondary"
                      size="xs"
                      data-testid={`new-project-${ws.id}`}
                      onClick={() => setNewProjectWorkspace(ws.id)}
                    >
                      <Plus className="h-3 w-3" />
                      New
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Compact Recent Projects List with Filter & Management */}
        <section aria-label="Recent Projects" className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                Recent Projects
              </h2>
              <div className="flex items-center gap-0.5 rounded-[5px] border border-border-subtle bg-bg-secondary p-0.5">
                {(['all', 'dsa', 'ui-testing', 'api-testing'] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setWorkspaceFilter(f)}
                    className={cn(
                      'rounded-[4px] px-2 py-0.5 text-[10px] font-medium transition-colors',
                      workspaceFilter === f
                        ? 'bg-bg-panel text-text-primary'
                        : 'text-text-muted hover:text-text-primary'
                    )}
                  >
                    {f === 'all' ? 'All' : WORKSPACE_LABELS[f]}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-44">
              <Search className="pointer-events-none absolute left-2 top-1.5 h-3 w-3 text-text-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter projects..."
                className="w-full rounded-[5px] border border-border-default bg-bg-secondary pl-6 pr-2 py-1 text-[11px] text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
              />
            </div>
          </div>

          {filteredProjects.length === 0 ? (
            <div className="rounded-md border border-dashed border-border-default bg-bg-secondary/50 px-4 py-8 text-center">
              <p className="text-xs text-text-secondary">
                {projects.length === 0
                  ? 'No local projects yet. Create one from a workspace above or press ⌘N.'
                  : 'No projects match the current filter.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border-default bg-bg-secondary">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-subtle text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                    <th className="py-2 pl-3.5 pr-3">Project Name</th>
                    <th className="py-2 px-3">Workspace</th>
                    <th className="py-2 px-3">Last Opened</th>
                    <th className="py-2 px-3">Project Type</th>
                    <th className="py-2 pl-3 pr-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle text-xs">
                  {filteredProjects.map((proj) => (
                    <tr
                      key={proj.id}
                      onClick={() => {
                        if (renamingId !== proj.id) openProject(proj.id);
                      }}
                      className="group cursor-pointer hover:bg-bg-hover transition-colors duration-100"
                    >
                      <td
                        className="py-2 pl-3.5 pr-3 font-medium text-text-primary"
                        onClick={(e) => {
                          if (renamingId === proj.id) e.stopPropagation();
                        }}
                      >
                        {renamingId === proj.id ? (
                          <form onSubmit={(e) => void handleRenameSubmit(e, proj.id)}>
                            <input
                              type="text"
                              value={renameValue}
                              onChange={(e) => setRenameValue(e.target.value)}
                              onBlur={() => setRenamingId(null)}
                              autoFocus
                              className="w-48 rounded border border-accent-primary bg-bg-primary px-1.5 py-0.5 text-xs text-text-primary focus:outline-none"
                            />
                          </form>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="truncate max-w-[220px]">{proj.name}</span>
                            <span className="text-[10px] font-mono text-text-muted">
                              {proj.files.length}f
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <Badge variant="default">{WORKSPACE_LABELS[proj.workspace]}</Badge>
                      </td>
                      <td className="py-2 px-3 text-[11px] text-text-secondary font-mono">
                        {formatRelativeTime(proj.lastOpenedAt ?? proj.updatedAt)}
                      </td>
                      <td className="py-2 px-3">
                        <span className="font-mono text-[11px] text-text-secondary uppercase">
                          {proj.buildTool === 'javac' ? 'Java 21' : proj.buildTool}
                        </span>
                      </td>
                      <td
                        className="py-2 pl-3 pr-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            onClick={() => openProject(proj.id)}
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] text-text-secondary hover:bg-bg-active hover:text-text-primary"
                          >
                            Open
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => {
                              setRenamingId(proj.id);
                              setRenameValue(proj.name);
                            }}
                            title="Rename project"
                            aria-label={`Rename ${proj.name}`}
                            className="rounded p-1 text-text-muted opacity-0 group-hover:opacity-100 hover:bg-bg-active hover:text-text-primary transition-opacity"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            onClick={async () => {
                              const copy = await duplicateProject(proj.id);
                              if (copy) addToast(`Duplicated "${proj.name}"`, 'success');
                            }}
                            title="Duplicate project"
                            aria-label={`Duplicate ${proj.name}`}
                            className="rounded p-1 text-text-muted opacity-0 group-hover:opacity-100 hover:bg-bg-active hover:text-text-primary transition-opacity"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteProject(proj)}
                            title="Delete project"
                            aria-label={`Delete ${proj.name}`}
                            className="rounded p-1 text-text-muted opacity-0 group-hover:opacity-100 hover:bg-status-error/15 hover:text-status-error transition-opacity"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-border-subtle py-3 text-center text-[11px] text-text-muted">
        {STACKLY_BRAND.name} · {STACKLY_BRAND.tagline} · Java 21
      </footer>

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

      {/* Project Deletion Confirmation Dialog */}
      <Dialog
        open={Boolean(confirmDeleteProject)}
        onClose={() => setConfirmDeleteProject(null)}
        title="Delete Project"
        description="This permanently removes the project and all its files from local IndexedDB storage."
        className="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-text-secondary">
            Are you sure you want to delete{' '}
            <span className="font-semibold text-text-primary">
              {confirmDeleteProject?.name}
            </span>
            ?
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setConfirmDeleteProject(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              data-testid="confirm-delete-project"
              onClick={async () => {
                if (!confirmDeleteProject) return;
                const name = confirmDeleteProject.name;
                await deleteProject(confirmDeleteProject.id);
                setConfirmDeleteProject(null);
                addToast(`Deleted "${name}"`, 'info');
              }}
            >
              Delete Project
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
