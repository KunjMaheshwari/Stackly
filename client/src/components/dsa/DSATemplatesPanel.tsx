import React, { useState } from 'react';
import { DSA_TEMPLATES, DSATemplate } from '@devspace/shared';
import { Copy, FilePlus2, Search } from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export const DSATemplatesPanel: React.FC = () => {
  const { getActiveProject, updateFileContent, createFile } = useWorkspaceStore();
  const [filter, setFilter] = useState('');
  const [selected, setSelected] = useState<DSATemplate | null>(null);
  const [editableCode, setEditableCode] = useState('');

  const project = getActiveProject();
  if (!project) return null;

  const filtered = DSA_TEMPLATES.filter(
    (t) =>
      t.name.toLowerCase().includes(filter.toLowerCase()) ||
      t.category.toLowerCase().includes(filter.toLowerCase())
  );

  const handleSelect = (tpl: DSATemplate) => {
    setSelected(tpl);
    setEditableCode(tpl.code);
  };

  const applyToActiveFile = () => {
    if (!selected) return;
    const target = project.activeFilePath || 'src/Main.java';
    updateFileContent(target, editableCode);
  };

  const createAsNewFile = () => {
    if (!selected) return;
    const className = selected.name.replace(/[^a-zA-Z0-9]/g, '') + 'Template';
    const adapted = editableCode.replace(/public class Main\b/, `public class ${className}`);
    createFile(`src/${className}.java`, adapted);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="p-2.5 border-b border-border-subtle">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-text-muted" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter 13 DSA templates..."
            className="w-full rounded-md border border-border-default bg-bg-primary pl-8 pr-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
          />
        </div>
      </div>

      {selected ? (
        <div className="flex-1 flex flex-col p-2.5 min-h-0 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-xs font-semibold text-text-primary">{selected.name}</h4>
              <p className="text-[11px] text-text-muted">{selected.category}</p>
            </div>
            <Button variant="ghost" size="xs" onClick={() => setSelected(null)}>
              Back
            </Button>
          </div>
          <textarea
            value={editableCode}
            onChange={(e) => setEditableCode(e.target.value)}
            className="flex-1 min-h-[180px] w-full rounded-md border border-border-default bg-bg-primary p-2 font-mono text-[11px] text-text-primary focus:border-accent-primary focus:outline-none resize-none"
          />
          <div className="flex items-center gap-1.5">
            <Button variant="primary" size="xs" onClick={applyToActiveFile} className="flex-1">
              <Copy className="h-3 w-3" />
              Apply to Current File
            </Button>
            <Button variant="secondary" size="xs" onClick={createAsNewFile}>
              <FilePlus2 className="h-3 w-3" />
              New File
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {filtered.map((tpl) => (
            <button
              key={tpl.id}
              onClick={() => handleSelect(tpl)}
              className="w-full text-left rounded-lg border border-border-subtle bg-bg-secondary p-2.5 hover:border-border-strong hover:bg-bg-hover transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-text-primary">{tpl.name}</span>
                <Badge>{tpl.category}</Badge>
              </div>
              <p className="mt-1 text-[11px] text-text-secondary line-clamp-2">
                {tpl.description}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
