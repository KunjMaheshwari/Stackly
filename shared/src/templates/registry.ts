import {
  DEFAULT_PROJECT_NOTES,
  Project,
  ProjectTemplate,
  WorkspaceType,
} from '../types/index.js';
import { dsaJavaTemplate } from './dsa.js';
import { seleniumMavenTemplate } from './selenium.js';
import { playwrightMavenTemplate } from './playwright.js';
import { restAssuredMavenTemplate, restAssuredGradleTemplate } from './restAssured.js';

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  dsaJavaTemplate,
  seleniumMavenTemplate,
  playwrightMavenTemplate,
  restAssuredMavenTemplate,
  restAssuredGradleTemplate,
];

export function getTemplatesByWorkspace(workspace: WorkspaceType): ProjectTemplate[] {
  return PROJECT_TEMPLATES.filter((t) => t.workspace === workspace);
}

export function getTemplateById(id: string): ProjectTemplate | undefined {
  return PROJECT_TEMPLATES.find((t) => t.id === id);
}

export function generateProjectFromTemplate(
  templateId: string,
  projectName: string,
  id: string
): Project {
  const template = getTemplateById(templateId);
  if (!template) {
    throw new Error(`Unknown project template: ${templateId}`);
  }

  const sanitizedName = projectName.trim() || template.defaultProjectName;
  const files = template.generateFiles(sanitizedName);
  const now = Date.now();
  const activeFile = files.some((f) => f.path === template.defaultActiveFile)
    ? template.defaultActiveFile
    : files[0]?.path ?? null;

  return {
    id,
    name: sanitizedName,
    workspace: template.workspace,
    templateId: template.id,
    buildTool: template.buildTool,
    files,
    notes: { ...DEFAULT_PROJECT_NOTES },
    activeFilePath: activeFile,
    openTabs: activeFile ? [activeFile] : [],
    createdAt: now,
    updatedAt: now,
  };
}
