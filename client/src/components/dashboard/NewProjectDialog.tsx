import React, { useEffect, useState } from 'react';
import { getTemplatesByWorkspace, ProjectTemplate, WorkspaceType } from '@devspace/shared';
import { Check, FolderPlus, Package } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';

interface NewProjectDialogProps {
  open: boolean;
  workspace: WorkspaceType;
  onClose: () => void;
  onCreate: (templateId: string, projectName: string) => Promise<void>;
}

const WORKSPACE_TITLES: Record<WorkspaceType, string> = {
  dsa: 'New DSA Project',
  'ui-testing': 'New UI Testing Project',
  'api-testing': 'New API Testing Project',
};

export const NewProjectDialog: React.FC<NewProjectDialogProps> = ({
  open,
  workspace,
  onClose,
  onCreate,
}) => {
  const templates = getTemplatesByWorkspace(workspace);
  const [selectedTemplate, setSelectedTemplate] = useState<ProjectTemplate>(templates[0]);
  const [projectName, setProjectName] = useState(
    templates[0]?.defaultProjectName ?? 'JavaProject'
  );
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open && templates.length > 0) {
      setSelectedTemplate(templates[0]);
      setProjectName(templates[0].defaultProjectName);
    }
  }, [open, workspace]);

  const handleSelectTemplate = (tpl: ProjectTemplate) => {
    setSelectedTemplate(tpl);
    setProjectName(tpl.defaultProjectName);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplate || !projectName.trim()) return;
    setCreating(true);
    try {
      await onCreate(selectedTemplate.id, projectName.trim());
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={WORKSPACE_TITLES[workspace]}
      description="Generate an editable Java 21 project structure."
      className="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {templates.length > 1 && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-text-secondary">
              Framework Template
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {templates.map((tpl) => {
                const isSelected = selectedTemplate?.id === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={cn(
                      'text-left rounded-md border p-2.5 transition-colors duration-100',
                      isSelected
                        ? 'border-accent-primary bg-accent-subtle'
                        : 'border-border-default bg-bg-secondary hover:border-border-strong'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-text-primary">
                        {tpl.name}
                      </span>
                      {isSelected && <Check className="h-3.5 w-3.5 text-accent-primary" />}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-text-secondary">
                      {tpl.description}
                    </p>
                    <div className="mt-2 flex items-center gap-1">
                      <Badge>{tpl.buildTool.toUpperCase()}</Badge>
                      <Badge>Java {tpl.javaVersion}</Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="project-name-input"
            className="text-[11px] font-medium text-text-secondary"
          >
            Project Name
          </label>
          <input
            id="project-name-input"
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="e.g. DSAProject"
            autoFocus
            className="w-full rounded-[5px] border border-border-default bg-bg-primary px-2.5 py-1.5 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
          />
        </div>

        {selectedTemplate && selectedTemplate.dependencies.length > 0 && (
          <div className="rounded-md border border-border-subtle bg-bg-secondary p-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted mb-1.5">
              <Package className="h-3 w-3" />
              Dependencies ({selectedTemplate.buildTool})
            </div>
            <div className="flex flex-wrap gap-1">
              {selectedTemplate.dependencies.map((dep) => (
                <Badge key={dep.artifactId}>
                  {dep.artifactId}:{dep.version}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border-subtle">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={creating || !projectName.trim()}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            {creating ? 'Generating...' : 'Create Project'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
