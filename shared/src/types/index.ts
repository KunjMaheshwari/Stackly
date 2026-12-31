export type WorkspaceType = 'dsa' | 'ui-testing' | 'api-testing';

export type BuildTool = 'javac' | 'maven' | 'gradle';

export interface ProjectFile {
  /** Normalized POSIX path relative to project root, e.g. "src/Main.java" */
  path: string;
  content: string;
  language: string;
  updatedAt: number;
}

export interface ProjectNotes {
  observations: string;
  initialApproach: string;
  optimizedApproach: string;
  timeComplexity: string;
  spaceComplexity: string;
  edgeCases: string;
}

export interface Project {
  id: string;
  name: string;
  workspace: WorkspaceType;
  templateId: string;
  buildTool: BuildTool;
  files: ProjectFile[];
  notes: ProjectNotes;
  activeFilePath: string | null;
  openTabs: string[];
  createdAt: number;
  updatedAt: number;
  lastOpenedAt?: number;
}

export interface TemplateDependency {
  groupId: string;
  artifactId: string;
  version: string;
  scope?: string;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  defaultProjectName: string;
  description: string;
  workspace: WorkspaceType;
  language: 'java';
  javaVersion: '21';
  buildTool: BuildTool;
  dependencies: TemplateDependency[];
  defaultActiveFile: string;
  generateFiles: (projectName: string) => ProjectFile[];
}

export interface DSATemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  code: string;
}

export type ExecutionAction =
  | 'compile'
  | 'run'
  | 'mvn-clean'
  | 'mvn-compile'
  | 'mvn-test'
  | 'mvn-clean-test'
  | 'gradle-build'
  | 'gradle-test';

export interface CompilerDiagnostic {
  file: string;
  line: number;
  column: number;
  severity: 'error' | 'warning';
  message: string;
}

export interface TestResultItem {
  suiteName?: string;
  className: string;
  methodName: string;
  status: 'passed' | 'failed' | 'skipped';
  durationMs?: number;
  errorMessage?: string;
  stackTrace?: string;
}

export interface DebugBreakpoint {
  file: string;
  line: number;
  className?: string;
}

export interface DebugStackFrame {
  index: number;
  className: string;
  methodName: string;
  file: string;
  line: number;
}

export interface DebugVariable {
  name: string;
  value: string;
  scope: 'argument' | 'local';
}

export interface DebugWatchResult {
  expression: string;
  value: string;
  error?: string;
}

export type DebugClientMessage =
  | {
      type: 'launch';
      mainClass?: string;
      files: Array<{ path: string; content: string }>;
      breakpoints: DebugBreakpoint[];
    }
  | { type: 'continue' }
  | { type: 'pause' }
  | { type: 'step-over' }
  | { type: 'step-into' }
  | { type: 'step-out' }
  | { type: 'set-breakpoint'; breakpoint: DebugBreakpoint }
  | { type: 'remove-breakpoint'; breakpoint: DebugBreakpoint }
  | { type: 'evaluate'; expression: string }
  | { type: 'stdin'; data: string }
  | { type: 'stop' };

export type DebugServerMessage =
  | { type: 'launched'; sessionId: string; mainClass: string }
  | {
      type: 'paused';
      reason: 'breakpoint' | 'step' | 'pause' | 'entry';
      file: string;
      line: number;
      className: string;
      methodName: string;
      frames: DebugStackFrame[];
      variables: DebugVariable[];
    }
  | { type: 'resumed' }
  | { type: 'evaluated'; result: DebugWatchResult }
  | { type: 'stdout'; data: string }
  | { type: 'stderr'; data: string }
  | { type: 'terminated'; exitCode: number | null }
  | { type: 'error'; message: string };

export interface ExecutionMetrics {
  durationMs: number;
  exitCode: number | null;
  memoryKb?: number;
  timedOut?: boolean;
  killed?: boolean;
  runtimeMode: 'docker' | 'local';
}

export type WSClientMessage =
  | {
      type: 'start';
      jobId?: string;
      action: ExecutionAction;
      buildTool: BuildTool;
      mainClass?: string;
      testFilter?: string;
      files: Array<{ path: string; content: string }>;
    }
  | {
      type: 'stdin';
      data: string;
    }
  | {
      type: 'kill';
    };

export type WSServerMessage =
  | {
      type: 'started';
      jobId: string;
      runtimeMode: 'docker' | 'local';
      command: string;
    }
  | {
      type: 'stdout';
      data: string;
    }
  | {
      type: 'stderr';
      data: string;
    }
  | {
      type: 'diagnostics';
      diagnostics: CompilerDiagnostic[];
    }
  | {
      type: 'test-results';
      results: TestResultItem[];
    }
  | {
      type: 'exit';
      metrics: ExecutionMetrics;
    }
  | {
      type: 'error';
      message: string;
    };

export interface CodeSnippet {
  id: string;
  title: string;
  category: string;
  description: string;
  code: string;
  createdAt: number;
  updatedAt: number;
}

export interface EditorSettings {
  theme: 'dark' | 'light';
  accentColor: 'violet' | 'blue' | 'emerald' | 'amber';
  uiDensity: 'compact' | 'comfortable';
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  tabSize: number;
  minimap: boolean;
  wordWrap: 'on' | 'off';
  vimMode: boolean;
  lineNumbers: 'on' | 'relative';
  terminalFontSize: number;
  terminalFontFamily: string;
  terminalCursorStyle: 'block' | 'bar' | 'underline';
  autosave: boolean;
  defaultWorkspace: WorkspaceType;
}

export const DEFAULT_PROJECT_NOTES: ProjectNotes = {
  observations: '',
  initialApproach: '',
  optimizedApproach: '',
  timeComplexity: '',
  spaceComplexity: '',
  edgeCases: '',
};

export const DEFAULT_EDITOR_SETTINGS: EditorSettings = {
  theme: 'dark',
  accentColor: 'violet',
  uiDensity: 'compact',
  fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, monospace",
  fontSize: 13,
  lineHeight: 20,
  tabSize: 4,
  minimap: false,
  wordWrap: 'off',
  vimMode: false,
  lineNumbers: 'on',
  terminalFontSize: 12.5,
  terminalFontFamily: "'JetBrains Mono', 'Fira Code', Menlo, monospace",
  terminalCursorStyle: 'bar',
  autosave: true,
  defaultWorkspace: 'dsa',
};
