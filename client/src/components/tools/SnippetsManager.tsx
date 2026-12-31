import React, { useState } from 'react';
import { Plus, Trash2, Copy, Code2, Pencil } from 'lucide-react';
import { CodeSnippet } from '@devspace/shared';
import { useToolsStore } from '@/store/useToolsStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

export const SnippetsManager: React.FC = () => {
  const { snippets, addSnippet, updateSnippet, deleteSnippet } = useToolsStore();
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [editing, setEditing] = useState<CodeSnippet | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('DSA');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');

  const categories = ['All', ...Array.from(new Set(snippets.map((s) => s.category)))];
  const visible =
    categoryFilter === 'All'
      ? snippets
      : snippets.filter((s) => s.category === categoryFilter);

  const startCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('DSA');
    setDescription('');
    setCode('');
    setIsCreating(true);
  };

  const startEdit = (s: CodeSnippet) => {
    setEditing(s);
    setTitle(s.title);
    setCategory(s.category);
    setDescription(s.description);
    setCode(s.code);
    setIsCreating(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim()) return;
    if (editing) {
      await updateSnippet(editing.id, { title, category, description, code });
    } else {
      await addSnippet({ title, category, description, code });
    }
    setIsCreating(false);
    setEditing(null);
  };

  const insertIntoEditor = (snippetCode: string) => {
    window.dispatchEvent(new CustomEvent('devspace:insert-code', { detail: snippetCode }));
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          Code Snippets
        </span>
        <Button variant="ghost" size="xs" onClick={startCreate}>
          <Plus className="h-3.5 w-3.5" />
          New
        </Button>
      </div>

      {isCreating ? (
        <form onSubmit={handleSave} className="p-2.5 space-y-2 overflow-y-auto">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Snippet title"
            required
            className="w-full rounded border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (DSA, UI Testing, API Testing)"
            className="w-full rounded border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
            className="w-full rounded border border-border-default bg-bg-primary px-2 py-1 text-xs text-text-primary focus:border-accent-primary focus:outline-none"
          />
          <textarea
            rows={6}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Java snippet code..."
            required
            className="w-full rounded border border-border-default bg-bg-primary p-2 font-mono text-[11px] text-text-primary focus:border-accent-primary focus:outline-none resize-none"
          />
          <div className="flex justify-end gap-1.5">
            <Button type="button" variant="ghost" size="xs" onClick={() => setIsCreating(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="xs">
              {editing ? 'Update' : 'Save'}
            </Button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap gap-1 border-b border-border-subtle p-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'bg-accent-subtle text-accent-primary'
                    : 'bg-bg-tertiary text-text-secondary hover:text-text-primary'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {visible.map((s) => (
              <div
                key={s.id}
                className="rounded-lg border border-border-subtle bg-bg-primary p-2.5 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-1">
                  <div>
                    <div className="text-xs font-medium text-text-primary">{s.title}</div>
                    <Badge className="mt-0.5">{s.category}</Badge>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => insertIntoEditor(s.code)}
                      title="Insert into Editor"
                      className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-accent-primary"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => void navigator.clipboard.writeText(s.code)}
                      title="Copy to Clipboard"
                      className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => startEdit(s)}
                      title="Edit Snippet"
                      className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      onClick={() => void deleteSnippet(s.id)}
                      title="Delete Snippet"
                      className="rounded p-1 text-text-muted hover:bg-red-500/15 hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                {s.description && (
                  <p className="text-[11px] text-text-muted">{s.description}</p>
                )}
                <pre className="max-h-24 overflow-hidden rounded bg-bg-secondary p-1.5 font-mono text-[10px] text-text-secondary">
                  {s.code}
                </pre>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
