import { create } from 'zustand';
import { CodeSnippet } from '@devspace/shared';
import * as db from '@/lib/db';
import { generateId } from '@/lib/utils';

interface ToolsState {
  snippets: CodeSnippet[];
  hydrateSnippets: () => Promise<void>;
  addSnippet: (snippet: Omit<CodeSnippet, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateSnippet: (id: string, patch: Partial<Omit<CodeSnippet, 'id' | 'createdAt'>>) => Promise<void>;
  deleteSnippet: (id: string) => Promise<void>;
}

export const useToolsStore = create<ToolsState>((set, get) => ({
  snippets: [],

  hydrateSnippets: async () => {
    const snippets = await db.listSnippets();
    set({ snippets });
  },

  addSnippet: async (data) => {
    const now = Date.now();
    const snippet: CodeSnippet = {
      ...data,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };
    await db.saveSnippet(snippet);
    set((s) => ({ snippets: [snippet, ...s.snippets] }));
  },

  updateSnippet: async (id, patch) => {
    const existing = get().snippets.find((s) => s.id === id);
    if (!existing) return;
    const updated: CodeSnippet = {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    };
    await db.saveSnippet(updated);
    set((s) => ({
      snippets: s.snippets.map((item) => (item.id === id ? updated : item)),
    }));
  },

  deleteSnippet: async (id) => {
    await db.deleteSnippet(id);
    set((s) => ({ snippets: s.snippets.filter((item) => item.id !== id) }));
  },
}));
