import { create } from 'zustand';
import { DEFAULT_EDITOR_SETTINGS, EditorSettings, WorkspaceType } from '@devspace/shared';
import * as db from '@/lib/db';
import { generateId } from '@/lib/utils';

export type LeftSidebarTab = 'explorer' | 'search' | 'snippets' | 'utilities';
export type BottomPanelTab = 'terminal' | 'output' | 'problems' | 'tests' | 'history';
export type RightPanelTab = 'notes' | 'timer' | 'templates' | 'debug' | 'info';
export type DevToolType = 'json' | 'regex' | 'api' | 'markdown' | null;

export interface ToastItem {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

interface UIState {
  settings: EditorSettings;
  leftSidebarOpen: boolean;
  leftSidebarTab: LeftSidebarTab;
  bottomPanelOpen: boolean;
  bottomPanelTab: BottomPanelTab;
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  splitEditorOpen: boolean;
  commandPaletteOpen: boolean;
  quickOpenOpen: boolean;
  settingsModalOpen: boolean;
  activeDevTool: DevToolType;
  newProjectWorkspace: WorkspaceType | null;
  toasts: ToastItem[];
  recentCommandIds: string[];

  hydrateSettings: () => Promise<void>;
  updateSettings: (patch: Partial<EditorSettings>) => void;
  resetSettings: () => void;
  toggleTheme: () => void;
  setLeftSidebarTab: (tab: LeftSidebarTab) => void;
  toggleLeftSidebar: () => void;
  setBottomPanelTab: (tab: BottomPanelTab) => void;
  toggleBottomPanel: () => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  toggleRightPanel: () => void;
  toggleSplitEditor: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setQuickOpenOpen: (open: boolean) => void;
  setSettingsModalOpen: (open: boolean) => void;
  setActiveDevTool: (tool: DevToolType) => void;
  setNewProjectWorkspace: (workspace: WorkspaceType | null) => void;
  addToast: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  recordCommandUsage: (commandId: string) => void;
}

function applyAppearanceToDocument(settings: EditorSettings) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (settings.theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  root.setAttribute('data-accent', settings.accentColor || 'violet');
  root.setAttribute('data-density', settings.uiDensity || 'compact');
}

function loadRecentCommands(): string[] {
  try {
    const raw = localStorage.getItem('devspace:recent-commands');
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const useUIStore = create<UIState>((set, get) => ({
  settings: DEFAULT_EDITOR_SETTINGS,
  leftSidebarOpen: true,
  leftSidebarTab: 'explorer',
  bottomPanelOpen: true,
  bottomPanelTab: 'terminal',
  rightPanelOpen: false,
  rightPanelTab: 'notes',
  splitEditorOpen: false,
  commandPaletteOpen: false,
  quickOpenOpen: false,
  settingsModalOpen: false,
  activeDevTool: null,
  newProjectWorkspace: null,
  toasts: [],
  recentCommandIds: loadRecentCommands(),

  hydrateSettings: async () => {
    const settings = await db.loadEditorSettings();
    applyAppearanceToDocument(settings);
    set({ settings });
  },

  updateSettings: (patch) => {
    const next = { ...get().settings, ...patch };
    applyAppearanceToDocument(next);
    set({ settings: next });
    void db.saveEditorSettings(next);
  },

  resetSettings: () => {
    applyAppearanceToDocument(DEFAULT_EDITOR_SETTINGS);
    set({ settings: DEFAULT_EDITOR_SETTINGS });
    void db.saveEditorSettings(DEFAULT_EDITOR_SETTINGS);
    get().addToast('Settings reset to defaults', 'info');
  },

  toggleTheme: () => {
    const nextTheme = get().settings.theme === 'dark' ? 'light' : 'dark';
    get().updateSettings({ theme: nextTheme });
  },

  setLeftSidebarTab: (tab) => set({ leftSidebarTab: tab, leftSidebarOpen: true }),
  toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
  setBottomPanelTab: (tab) => set({ bottomPanelTab: tab, bottomPanelOpen: true }),
  toggleBottomPanel: () => set((s) => ({ bottomPanelOpen: !s.bottomPanelOpen })),
  setRightPanelTab: (tab) => set({ rightPanelTab: tab, rightPanelOpen: true }),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
  toggleSplitEditor: () => set((s) => ({ splitEditorOpen: !s.splitEditorOpen })),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setQuickOpenOpen: (open) => set({ quickOpenOpen: open }),
  setSettingsModalOpen: (open) => set({ settingsModalOpen: open }),
  setActiveDevTool: (tool) => set({ activeDevTool: tool }),
  setNewProjectWorkspace: (workspace) => set({ newProjectWorkspace: workspace }),

  addToast: (message, type = 'info') => {
    const id = generateId();
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 2600);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  recordCommandUsage: (commandId) => {
    const next = [commandId, ...get().recentCommandIds.filter((id) => id !== commandId)].slice(
      0,
      6
    );
    set({ recentCommandIds: next });
    try {
      localStorage.setItem('devspace:recent-commands', JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  },
}));
