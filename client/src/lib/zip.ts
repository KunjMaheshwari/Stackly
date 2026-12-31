import JSZip from 'jszip';
import {
  BuildTool,
  DEFAULT_PROJECT_NOTES,
  inferLanguageFromPath,
  isValidRelativePath,
  Project,
  ProjectFile,
  WorkspaceType,
} from '@devspace/shared';
import { generateId } from './utils';

export async function exportProjectAsZip(project: Project): Promise<void> {
  const zip = new JSZip();

  for (const file of project.files) {
    zip.file(file.path, file.content);
  }

  zip.file(
    '.devspace.json',
    JSON.stringify(
      {
        name: project.name,
        workspace: project.workspace,
        templateId: project.templateId,
        buildTool: project.buildTool,
        notes: project.notes,
      },
      null,
      2
    )
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadSingleFile(file: ProjectFile): void {
  const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.path.split('/').pop() || 'file.txt';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importProjectFromZip(
  zipFile: File,
  fallbackWorkspace: WorkspaceType = 'dsa'
): Promise<Project> {
  const zip = await JSZip.loadAsync(zipFile);
  const files: ProjectFile[] = [];
  let metadata: Partial<{
    name: string;
    workspace: WorkspaceType;
    templateId: string;
    buildTool: BuildTool;
    notes: Project['notes'];
  }> = {};

  const now = Date.now();
  const entries = Object.values(zip.files);

  for (const entry of entries) {
    if (entry.dir) continue;
    const rawPath = entry.name.replace(/^\/+/, '');
    if (rawPath === '.devspace.json') {
      try {
        metadata = JSON.parse(await entry.async('string'));
      } catch {
        // Ignore malformed metadata
      }
      continue;
    }

    if (!isValidRelativePath(rawPath)) continue;
    if (rawPath.startsWith('__MACOSX/')) continue;

    const content = await entry.async('string');
    files.push({
      path: rawPath,
      content,
      language: inferLanguageFromPath(rawPath),
      updatedAt: now,
    });
  }

  if (files.length === 0) {
    throw new Error('The selected ZIP archive does not contain any valid project files.');
  }

  const hasPom = files.some((f) => f.path === 'pom.xml');
  const hasGradle = files.some((f) => f.path === 'build.gradle' || f.path === 'build.gradle.kts');
  const inferredBuildTool: BuildTool = metadata.buildTool
    ? metadata.buildTool
    : hasPom
      ? 'maven'
      : hasGradle
        ? 'gradle'
        : 'javac';

  const baseName = zipFile.name.replace(/\.zip$/i, '') || 'ImportedProject';
  const defaultFile =
    files.find((f) => f.path.endsWith('.java'))?.path || files[0].path;

  return {
    id: generateId(),
    name: metadata.name || baseName,
    workspace: metadata.workspace || fallbackWorkspace,
    templateId: metadata.templateId || 'imported',
    buildTool: inferredBuildTool,
    files,
    notes: metadata.notes ? { ...DEFAULT_PROJECT_NOTES, ...metadata.notes } : { ...DEFAULT_PROJECT_NOTES },
    activeFilePath: defaultFile,
    openTabs: [defaultFile],
    createdAt: now,
    updatedAt: now,
  };
}
