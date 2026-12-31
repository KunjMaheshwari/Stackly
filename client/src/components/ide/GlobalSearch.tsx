import React, { useMemo, useState } from 'react';
import { Search, FileCode2 } from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

interface SearchMatch {
  path: string;
  line: number;
  preview: string;
}

export const GlobalSearch: React.FC = () => {
  const { getActiveProject, setActiveFile } = useWorkspaceStore();
  const [query, setQuery] = useState('');
  const project = getActiveProject();

  const matches = useMemo<SearchMatch[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q || !project) return [];
    const results: SearchMatch[] = [];

    for (const file of project.files) {
      const lines = file.content.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(q)) {
          results.push({
            path: file.path,
            line: i + 1,
            preview: lines[i].trim().slice(0, 120),
          });
          if (results.length >= 100) return results;
        }
      }
    }
    return results;
  }, [query, project]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-border-subtle px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          Search Project
        </span>
      </div>

      <div className="p-2.5 border-b border-border-subtle">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across files..."
            className="w-full rounded-md border border-border-default bg-bg-primary pl-8 pr-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5">
        {query.trim() && matches.length === 0 && (
          <p className="p-3 text-center text-xs text-text-muted">No matches found.</p>
        )}
        {matches.map((m, idx) => (
          <button
            key={`${m.path}:${m.line}:${idx}`}
            onClick={() => setActiveFile(m.path)}
            className="w-full text-left rounded-md px-2 py-1.5 hover:bg-bg-hover transition-colors"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-primary">
              <FileCode2 className="h-3 w-3 shrink-0 text-accent-primary" />
              <span className="truncate">{m.path}</span>
              <span className="ml-auto text-[10px] text-text-muted">:{m.line}</span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[11px] text-text-secondary">
              {m.preview}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
};
