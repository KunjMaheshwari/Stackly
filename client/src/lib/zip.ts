import JSZip from 'jszip';
import {
  BuildTool,
  DEFAULT_PROJECT_NOTES,
  inferLanguageFromPath,
  isValidRelativePath,
  Project,
  ProjectFile,
  validateProjectFiles,
  WorkspaceType,
} from '@devspace/shared';
import { generateId } from './utils';

const MAX_ZIP_FILE_BYTES = 10 * 1024 * 1024; // 10 MB archive cap
const MAX_IMPORT_FILES = 200;
const MAX_SINGLE_FILE_BYTES = 512 * 1024; // 512 KB per file
const MAX_TOTAL_UNCOMPRESSED_BYTES = 15 * 1024 * 1024; // 15 MB anti-ZIP-bomb cap

const FORBIDDEN_EXTENSIONS = new Set([
  'exe',
  'sh',
  'bat',
  'cmd',
  'dll',
  'so',
  'dylib',
  'jar',
  'class',
  'bin',
]);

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
  if (zipFile.size > MAX_ZIP_FILE_BYTES) {
    throw new Error(
      `ZIP archive exceeds the maximum allowed size (${Math.round(MAX_ZIP_FILE_BYTES / (1024 * 1024))} MB).`
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(zipFile);
  } catch {
    throw new Error('The selected file is not a valid ZIP archive.');
  }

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
  let totalUncompressedBytes = 0;

  for (const entry of entries) {
    if (entry.dir) continue;
    const unsafeName = (entry as unknown as { unsafeOriginalName?: string }).unsafeOriginalName;
    if (unsafeName && !isValidRelativePath(unsafeName.replace(/^\/+/, ''))) {
      throw new Error(`Unsafe file path detected in ZIP archive: "${unsafeName}".`);
    }
    const rawPath = entry.name.replace(/^\/+/, '');

    if (rawPath.startsWith('__MACOSX/')) continue;

    if (rawPath === '.devspace.json') {
      try {
        metadata = JSON.parse(await entry.async('string'));
      } catch {
        // Ignore malformed metadata
      }
      continue;
    }

    // Explicitly reject path traversal instead of silently ignoring
    if (!isValidRelativePath(rawPath)) {
      throw new Error(`Unsafe file path detected in ZIP archive: "${entry.name}".`);
    }

    const ext = rawPath.split('.').pop()?.toLowerCase() ?? '';
    if (FORBIDDEN_EXTENSIONS.has(ext)) {
      throw new Error(`Unsupported binary or executable file type in ZIP archive: "${rawPath}".`);
    }

    if (files.length >= MAX_IMPORT_FILES) {
      throw new Error(`ZIP archive exceeds maximum allowed file count (${MAX_IMPORT_FILES}).`);
    }

    const bytes = await entry.async('uint8array');
    if (bytes.byteLength > MAX_SINGLE_FILE_BYTES) {
      throw new Error(
        `File "${rawPath}" exceeds maximum allowed uncompressed size (${Math.round(MAX_SINGLE_FILE_BYTES / 1024)} KB).`
      );
    }

    totalUncompressedBytes += bytes.byteLength;
    if (totalUncompressedBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error(
        `ZIP archive exceeds maximum total uncompressed size (${Math.round(MAX_TOTAL_UNCOMPRESSED_BYTES / (1024 * 1024))} MB).`
      );
    }

    const content = new TextDecoder('utf-8').decode(bytes);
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

  const securityCheck = validateProjectFiles(files, {
    maxFiles: MAX_IMPORT_FILES,
    maxFileSizeBytes: MAX_SINGLE_FILE_BYTES,
  });
  if (!securityCheck.valid) {
    throw new Error(`ZIP security validation failed: ${securityCheck.errors[0]}`);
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
  const defaultFile = files.find((f) => f.path.endsWith('.java'))?.path || files[0].path;

  return {
    id: generateId(),
    name: metadata.name || baseName,
    workspace: metadata.workspace || fallbackWorkspace,
    templateId: metadata.templateId || 'imported',
    buildTool: inferredBuildTool,
    files,
    notes: metadata.notes
      ? { ...DEFAULT_PROJECT_NOTES, ...metadata.notes }
      : { ...DEFAULT_PROJECT_NOTES },
    activeFilePath: defaultFile,
    openTabs: [defaultFile],
    createdAt: now,
    updatedAt: now,
  };
}
