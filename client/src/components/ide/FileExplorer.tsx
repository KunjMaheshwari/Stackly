import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  FilePlus,
  FolderPlus,
  Trash2,
  Pencil,
  Download,
  FlaskConical,
} from 'lucide-react';
import { ProjectFile } from '@devspace/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { downloadSingleFile } from '@/lib/zip';
import { cn } from '@/lib/utils';

interface TreeNode {
  name: string;
  path: string;
  type: 'folder' | 'file';
  children?: TreeNode[];
  file?: ProjectFile;
}

function buildFileTree(files: ProjectFile[]): TreeNode[] {
  const root: TreeNode[] = [];

  for (const file of files) {
    const parts = file.path.split('/');
    let currentLevel = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const currentPath = parts.slice(0, i + 1).join('/');
      const isFile = i === parts.length - 1;

      if (isFile && part === '.gitkeep') {
        continue;
      }

      let existing = currentLevel.find((n) => n.name === part && n.type === (isFile ? 'file' : 'folder'));
      if (!existing) {
        existing = isFile
          ? { name: part, path: currentPath, type: 'file', file }
          : { name: part, path: currentPath, type: 'folder', children: [] };
        currentLevel.push(existing);
      }

      if (!isFile && existing.children) {
        currentLevel = existing.children;
      }
    }
  }

  const sortNodes = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    for (const node of nodes) {
      if (node.children) sortNodes(node.children);
    }
    return nodes;
  };

  return sortNodes(root);
}

export const FileExplorer: React.FC = () => {
  const {
    getActiveProject,
    setActiveFile,
    createFile,
    createFolder,
    renameFile,
    deleteFile,
    deleteFolder,
  } = useWorkspaceStore();

  const project = getActiveProject();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    src: true,
    'src/main': true,
    'src/main/java': true,
    'src/test': true,
    'src/test/java': true,
    'src/test/resources': true,
  });

  const [creatingMode, setCreatingMode] = useState<'file' | 'folder' | null>(null);
  const [newPathInput, setNewPathInput] = useState('');
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const tree = useMemo(() => buildFileTree(project?.files ?? []), [project?.files]);

  if (!project) return null;

  const toggleFolder = (folderPath: string) => {
    setExpanded((prev) => ({ ...prev, [folderPath]: !(prev[folderPath] ?? true) }));
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPathInput.trim().replace(/^\/+/, '');
    if (!cleaned) {
      setCreatingMode(null);
      return;
    }

    if (creatingMode === 'folder') {
      createFolder(cleaned);
      setExpanded((prev) => ({ ...prev, [cleaned]: true }));
    } else if (creatingMode === 'file') {
      let defaultContent = '';
      if (cleaned.endsWith('.java')) {
        const className = cleaned.split('/').pop()?.replace(/\.java$/, '') || 'NewClass';
        const srcIdx = cleaned.indexOf('java/');
        let pkgLine = '';
        if (srcIdx !== -1) {
          const rel = cleaned.slice(srcIdx + 5);
          const dir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
          if (dir) pkgLine = `package ${dir.replace(/\//g, '.')};\n\n`;
        }
        defaultContent = `${pkgLine}public class ${className} {\n    \n}\n`;
      }
      createFile(cleaned, defaultContent);
    }

    setNewPathInput('');
    setCreatingMode(null);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (renamingPath && renameValue.trim()) {
      renameFile(renamingPath, renameValue.trim());
    }
    setRenamingPath(null);
    setRenameValue('');
  };

  const renderNode = (node: TreeNode, depth: number) => {
    if (node.type === 'folder') {
      const isOpen = expanded[node.path] ?? true;
      return (
        <div key={node.path}>
          <div
            className="group flex items-center justify-between pr-2 py-1 text-xs text-text-secondary hover:bg-bg-hover hover:text-text-primary cursor-pointer rounded-sm"
            style={{ paddingLeft: `${depth * 12 + 8}px` }}
            onClick={() => toggleFolder(node.path)}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {isOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-text-muted" />
              )}
              {isOpen ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
              )}
              <span className="truncate">{node.name}</span>
            </div>
            <div
              className="hidden group-hover:flex items-center gap-0.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => {
                  setCreatingMode('file');
                  setNewPathInput(`${node.path}/`);
                }}
                title="New file in folder"
                className="rounded p-0.5 hover:bg-bg-active text-text-muted hover:text-text-primary"
              >
                <FilePlus className="h-3 w-3" />
              </button>
              <button
                onClick={() => deleteFolder(node.path)}
                title="Delete folder"
                className="rounded p-0.5 hover:bg-red-500/20 text-text-muted hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
          {isOpen && node.children?.map((child) => renderNode(child, depth + 1))}
        </div>
      );
    }

    const isActive = project.activeFilePath === node.path;
    const isJava = node.name.endsWith('.java');

    if (renamingPath === node.path) {
      return (
        <form
          key={node.path}
          onSubmit={handleRenameSubmit}
          className="px-2 py-1"
          style={{ paddingLeft: `${depth * 12 + 20}px` }}
        >
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => setRenamingPath(null)}
            autoFocus
            className="w-full rounded border border-accent-primary bg-bg-primary px-1.5 py-0.5 text-xs text-text-primary focus:outline-none"
          />
        </form>
      );
    }

    return (
      <div
        key={node.path}
        data-testid={`file-node-${node.path}`}
        onClick={() => setActiveFile(node.path)}
        style={{ paddingLeft: `${depth * 12 + 22}px` }}
        className={cn(
          'group flex items-center justify-between pr-2 py-1 text-xs cursor-pointer rounded-sm',
          isActive
            ? 'bg-accent-subtle text-text-primary font-medium'
            : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {isJava ? (
            <FileCode2 className="h-3.5 w-3.5 shrink-0 text-orange-400" />
          ) : (
            <FileText className="h-3.5 w-3.5 shrink-0 text-text-muted" />
          )}
          <span className="truncate">{node.name}</span>
        </div>

        <div
          className="hidden group-hover:flex items-center gap-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          {node.file && (
            <button
              onClick={() => downloadSingleFile(node.file!)}
              title="Download file"
              className="rounded p-0.5 hover:bg-bg-active text-text-muted hover:text-text-primary"
            >
              <Download className="h-3 w-3" />
            </button>
          )}
          <button
            onClick={() => {
              setRenamingPath(node.path);
              setRenameValue(node.path);
            }}
            title="Rename file"
            className="rounded p-0.5 hover:bg-bg-active text-text-muted hover:text-text-primary"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            onClick={() => deleteFile(node.path)}
            title="Delete file"
            className="rounded p-0.5 hover:bg-red-500/20 text-text-muted hover:text-red-400"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col select-none">
      <div className="flex items-center justify-between border-b border-border-subtle px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          Explorer
        </span>
        <div className="flex items-center gap-1">
          {project.workspace !== 'dsa' && (
            <button
              onClick={() => {
                const count = project.files.filter((f) => f.path.endsWith('Test.java')).length;
                const className = `Custom${count + 1}Test`;
                createFile(
                  `src/test/java/tests/${className}.java`,
                  `package tests;\n\nimport base.BaseTest;\nimport org.testng.Assert;\nimport org.testng.annotations.Test;\n\npublic class ${className} extends BaseTest {\n\n    @Test(description = "Verify custom scenario")\n    public void testScenario() {\n        Assert.assertTrue(true);\n    }\n}\n`
                );
              }}
              title="New TestNG Test Class"
              data-testid="btn-new-test-class"
              className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-accent-primary"
            >
              <FlaskConical className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={() => {
              setCreatingMode('file');
              setNewPathInput('src/');
            }}
            title="New File / Java Class"
            data-testid="btn-new-file"
            className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary"
          >
            <FilePlus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => {
              setCreatingMode('folder');
              setNewPathInput('src/');
            }}
            title="New Folder / Package"
            data-testid="btn-new-folder"
            className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary"
          >
            <FolderPlus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {creatingMode && (
        <form onSubmit={handleCreateSubmit} className="border-b border-border-subtle p-2 bg-bg-tertiary/50">
          <label className="block text-[10px] font-medium text-text-muted mb-1">
            {creatingMode === 'file' ? 'New file path (e.g. src/Solution.java)' : 'New folder path'}
          </label>
          <input
            type="text"
            value={newPathInput}
            onChange={(e) => setNewPathInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setCreatingMode(null);
            }}
            autoFocus
            className="w-full rounded border border-accent-primary bg-bg-primary px-2 py-1 text-xs text-text-primary focus:outline-none"
          />
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1.5 px-1">
        {tree.map((node) => renderNode(node, 0))}
      </div>
    </div>
  );
};
