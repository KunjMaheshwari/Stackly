import { create } from 'zustand';
import {
  generateProjectFromTemplate,
  inferLanguageFromPath,
  Project,
  ProjectFile,
  ProjectNotes,
  WorkspaceType,
} from '@devspace/shared';
import * as db from '@/lib/db';
import { generateId } from '@/lib/utils';

export type SaveStatus = 'saved' | 'saving' | 'unsaved';

interface WorkspaceState {
  projects: Project[];
  activeProjectId: string | null;
  saveStatus: SaveStatus;
  hydrated: boolean;

  hydrate: () => Promise<void>;
  getActiveProject: () => Project | null;
  createProject: (templateId: string, projectName: string) => Promise<Project>;
  importProject: (project: Project) => Promise<void>;
  openProject: (projectId: string) => void;
  closeProjectToDashboard: () => void;
  renameProject: (projectId: string, newName: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<Project | null>;
  deleteProject: (projectId: string) => Promise<void>;
  resetDsaMainFile: () => void;

  setActiveFile: (filePath: string) => void;
  closeTab: (filePath: string) => void;
  updateFileContent: (filePath: string, content: string) => void;
  createFile: (filePath: string, content?: string) => void;
  createFolder: (folderPath: string) => void;
  renameFile: (oldPath: string, newPath: string) => void;
  deleteFile: (filePath: string) => void;
  deleteFolder: (folderPath: string) => void;
  updateNotes: (notes: Partial<ProjectNotes>) => void;
  saveNow: () => Promise<void>;
  getProjectsByWorkspace: (workspace: WorkspaceType) => Project[];
}

let autosaveTimer: ReturnType<typeof setTimeout> | null = null;

export const useWorkspaceStore = create<WorkspaceState>((set, get) => {
  const scheduleAutosave = (project: Project) => {
    set({ saveStatus: 'unsaved' });
    if (autosaveTimer) clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(async () => {
      set({ saveStatus: 'saving' });
      try {
        await db.saveProject(project);
        set({ saveStatus: 'saved' });
      } catch (err) {
        console.error('Autosave failed:', err);
        set({ saveStatus: 'unsaved' });
      }
    }, 650);
  };

  const mutateActiveProject = (updater: (project: Project) => Project) => {
    const { projects, activeProjectId } = get();
    if (!activeProjectId) return;
    const idx = projects.findIndex((p) => p.id === activeProjectId);
    if (idx === -1) return;

    const updated = {
      ...updater(projects[idx]),
      updatedAt: Date.now(),
    };
    const nextProjects = [...projects];
    nextProjects[idx] = updated;
    set({ projects: nextProjects });
    scheduleAutosave(updated);
  };

  return {
    projects: [],
    activeProjectId: null,
    saveStatus: 'saved',
    hydrated: false,

    hydrate: async () => {
      const projects = await db.listProjects();
      set({ projects, hydrated: true });
    },

    getActiveProject: () => {
      const { projects, activeProjectId } = get();
      if (!activeProjectId) return null;
      return projects.find((p) => p.id === activeProjectId) ?? null;
    },

    createProject: async (templateId, projectName) => {
      const project = generateProjectFromTemplate(templateId, projectName, generateId());
      await db.saveProject(project);
      set((state) => ({
        projects: [project, ...state.projects],
        activeProjectId: project.id,
        saveStatus: 'saved',
      }));
      return project;
    },

    importProject: async (project) => {
      await db.saveProject(project);
      set((state) => ({
        projects: [project, ...state.projects],
        activeProjectId: project.id,
        saveStatus: 'saved',
      }));
    },

    openProject: (projectId) => {
      const now = Date.now();
      const target = get().projects.find((p) => p.id === projectId);
      if (target) {
        const updated = { ...target, lastOpenedAt: now };
        void db.saveProject(updated);
        set((state) => ({
          projects: state.projects.map((p) => (p.id === projectId ? updated : p)),
          activeProjectId: projectId,
          saveStatus: 'saved',
        }));
      } else {
        set({ activeProjectId: projectId, saveStatus: 'saved' });
      }
    },

    closeProjectToDashboard: () => {
      void get().saveNow();
      set({ activeProjectId: null });
    },

    renameProject: async (projectId, newName) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      const target = get().projects.find((p) => p.id === projectId);
      if (!target) return;
      const updated = { ...target, name: trimmed, updatedAt: Date.now() };
      await db.saveProject(updated);
      set((state) => ({
        projects: state.projects.map((p) => (p.id === projectId ? updated : p)),
      }));
    },

    duplicateProject: async (projectId) => {
      const source = get().projects.find((p) => p.id === projectId);
      if (!source) return null;
      const now = Date.now();
      const copy: Project = {
        ...source,
        id: generateId(),
        name: `${source.name} Copy`,
        files: source.files.map((f) => ({ ...f, updatedAt: now })),
        notes: { ...source.notes },
        openTabs: [...source.openTabs],
        createdAt: now,
        updatedAt: now,
        lastOpenedAt: now,
      };
      await db.saveProject(copy);
      set((state) => ({ projects: [copy, ...state.projects] }));
      return copy;
    },

    deleteProject: async (projectId) => {
      await db.deleteProject(projectId);
      set((state) => ({
        projects: state.projects.filter((p) => p.id !== projectId),
        activeProjectId: state.activeProjectId === projectId ? null : state.activeProjectId,
      }));
    },

    resetDsaMainFile: () => {
      const defaultMain = `public class Main {\n    public static void main(String[] args) {\n        // Write your solution here\n        System.out.println("Hello from DevSpace IDE!");\n    }\n}\n`;
      mutateActiveProject((p) => {
        const hasMain = p.files.some((f) => f.path === 'src/Main.java');
        const files = hasMain
          ? p.files.map((f) =>
              f.path === 'src/Main.java' ? { ...f, content: defaultMain, updatedAt: Date.now() } : f
            )
          : [
              ...p.files,
              {
                path: 'src/Main.java',
                content: defaultMain,
                language: 'java',
                updatedAt: Date.now(),
              },
            ];
        return {
          ...p,
          files,
          activeFilePath: 'src/Main.java',
          openTabs: p.openTabs.includes('src/Main.java')
            ? p.openTabs
            : [...p.openTabs, 'src/Main.java'],
        };
      });
    },

    setActiveFile: (filePath) => {
      mutateActiveProject((p) => {
        const openTabs = p.openTabs.includes(filePath)
          ? p.openTabs
          : [...p.openTabs, filePath];
        return { ...p, activeFilePath: filePath, openTabs };
      });
    },

    closeTab: (filePath) => {
      mutateActiveProject((p) => {
        const openTabs = p.openTabs.filter((t) => t !== filePath);
        let activeFilePath = p.activeFilePath;
        if (activeFilePath === filePath) {
          activeFilePath = openTabs[openTabs.length - 1] ?? null;
        }
        return { ...p, openTabs, activeFilePath };
      });
    },

    updateFileContent: (filePath, content) => {
      mutateActiveProject((p) => ({
        ...p,
        files: p.files.map((f) =>
          f.path === filePath ? { ...f, content, updatedAt: Date.now() } : f
        ),
      }));
    },

    createFile: (filePath, content = '') => {
      const normalized = filePath.replace(/^\/+/, '').replace(/\\/g, '/');
      if (!normalized) return;
      mutateActiveProject((p) => {
        if (p.files.some((f) => f.path === normalized)) {
          return {
            ...p,
            activeFilePath: normalized,
            openTabs: p.openTabs.includes(normalized) ? p.openTabs : [...p.openTabs, normalized],
          };
        }
        const newFile: ProjectFile = {
          path: normalized,
          content,
          language: inferLanguageFromPath(normalized),
          updatedAt: Date.now(),
        };
        return {
          ...p,
          files: [...p.files, newFile].sort((a, b) => a.path.localeCompare(b.path)),
          activeFilePath: normalized,
          openTabs: [...p.openTabs, normalized],
        };
      });
    },

    createFolder: (folderPath) => {
      const clean = folderPath.replace(/^\/+|\/+$/g, '').replace(/\\/g, '/');
      if (!clean) return;
      get().createFile(`${clean}/.gitkeep`, '');
    },

    renameFile: (oldPath, newPath) => {
      const normalized = newPath.replace(/^\/+/, '').replace(/\\/g, '/');
      if (!normalized || normalized === oldPath) return;
      mutateActiveProject((p) => {
        if (p.files.some((f) => f.path === normalized)) return p;
        return {
          ...p,
          files: p.files
            .map((f) =>
              f.path === oldPath
                ? { ...f, path: normalized, language: inferLanguageFromPath(normalized), updatedAt: Date.now() }
                : f
            )
            .sort((a, b) => a.path.localeCompare(b.path)),
          activeFilePath: p.activeFilePath === oldPath ? normalized : p.activeFilePath,
          openTabs: p.openTabs.map((t) => (t === oldPath ? normalized : t)),
        };
      });
    },

    deleteFile: (filePath) => {
      mutateActiveProject((p) => {
        const files = p.files.filter((f) => f.path !== filePath);
        const openTabs = p.openTabs.filter((t) => t !== filePath);
        const activeFilePath =
          p.activeFilePath === filePath ? openTabs[openTabs.length - 1] ?? files[0]?.path ?? null : p.activeFilePath;
        return { ...p, files, openTabs, activeFilePath };
      });
    },

    deleteFolder: (folderPath) => {
      const prefix = folderPath.replace(/\/+$/, '') + '/';
      mutateActiveProject((p) => {
        const files = p.files.filter((f) => !f.path.startsWith(prefix));
        const openTabs = p.openTabs.filter((t) => !t.startsWith(prefix));
        const activeFilePath =
          p.activeFilePath && p.activeFilePath.startsWith(prefix)
            ? openTabs[openTabs.length - 1] ?? files[0]?.path ?? null
            : p.activeFilePath;
        return { ...p, files, openTabs, activeFilePath };
      });
    },

    updateNotes: (notesPatch) => {
      mutateActiveProject((p) => ({
        ...p,
        notes: { ...p.notes, ...notesPatch },
      }));
    },

    saveNow: async () => {
      if (autosaveTimer) {
        clearTimeout(autosaveTimer);
        autosaveTimer = null;
      }
      const active = get().getActiveProject();
      if (!active) return;
      set({ saveStatus: 'saving' });
      try {
        await db.saveProject(active);
        set({ saveStatus: 'saved' });
      } catch (err) {
        console.error('Save failed:', err);
        set({ saveStatus: 'unsaved' });
      }
    },

    getProjectsByWorkspace: (workspace) => {
      return get().projects.filter((p) => p.workspace === workspace);
    },
  };
});
