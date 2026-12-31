import React, { useEffect, useRef, useState } from 'react';
import Editor, { Monaco, OnMount } from '@monaco-editor/react';
import type * as monacoEditor from 'monaco-editor';
import { initVimMode } from 'monaco-vim';
import {
  X,
  FileCode2,
  FileText,
  AlignLeft,
  Columns2,
  MoreHorizontal,
  Keyboard,
  Map as MapIcon,
  WrapText,
} from 'lucide-react';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useDebugStore } from '@/store/useDebugStore';
import { useUIStore } from '@/store/useUIStore';
import { StacklyLogo } from '@/components/brand/StacklyLogo';
import {
  organizeJavaImports,
  registerJavaLanguageService,
} from '@/lib/javaLanguageService';
import { cn } from '@/lib/utils';

let monacoConfigured = false;

function configureMonaco(monaco: Monaco) {
  if (monacoConfigured) return;
  monacoConfigured = true;

  // Register original DevSpace Dark theme (#0D1117 editor surface)
  monaco.editor.defineTheme('devspace-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '626A78', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'C4B5FD' },
      { token: 'string', foreground: '86EFAC' },
      { token: 'number', foreground: 'FCD34D' },
      { token: 'type', foreground: '93C5FD' },
      { token: 'identifier', foreground: 'E6EAF0' },
    ],
    colors: {
      'editor.background': '#0D1117',
      'editor.foreground': '#E6EAF0',
      'editor.lineHighlightBackground': '#141923',
      'editor.selectionBackground': '#A78BFA33',
      'editor.inactiveSelectionBackground': '#A78BFA1C',
      'editorLineNumber.foreground': '#4A5160',
      'editorLineNumber.activeForeground': '#9CA3AF',
      'editorCursor.foreground': '#A78BFA',
      'editorIndentGuide.background': '#1D222D',
      'editorIndentGuide.activeBackground': '#313847',
      'editorWidget.background': '#141820',
      'editorWidget.border': '#252A33',
    },
  });

  // Register crisp DevSpace Light theme
  monaco.editor.defineTheme('devspace-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '7D8597', fontStyle: 'italic' },
      { token: 'keyword', foreground: '6D28D9' },
      { token: 'string', foreground: '15803D' },
      { token: 'number', foreground: 'B45309' },
      { token: 'type', foreground: '1D4ED8' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#111318',
      'editor.lineHighlightBackground': '#F5F6FA',
      'editor.selectionBackground': '#7C5CFC24',
      'editorLineNumber.foreground': '#9CA3AF',
      'editorLineNumber.activeForeground': '#374151',
      'editorCursor.foreground': '#7C5CFC',
      'editorIndentGuide.background': '#ECEEF4',
    },
  });

  registerJavaLanguageService(
    monaco,
    () => useWorkspaceStore.getState().getActiveProject()?.files ?? [],
    () => useUIStore.getState().settings.tabSize
  );
}

export const EditorPane: React.FC = () => {
  const { getActiveProject, setActiveFile, closeTab, updateFileContent, saveStatus } =
    useWorkspaceStore();
  const { diagnostics } = useExecutionStore();
  const { breakpoints, pausedLocation, toggleBreakpoint } = useDebugStore();
  const { settings, updateSettings, splitEditorOpen, toggleSplitEditor } = useUIStore();

  const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const vimModeRef = useRef<{ dispose: () => void } | null>(null);
  const vimStatusRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);

  const [moreOpen, setMoreOpen] = useState(false);

  const project = getActiveProject();
  const activeFile = project?.files.find((f) => f.path === project.activeFilePath) ?? null;

  // Pick a second file for Split Editor view
  const secondaryTabPath =
    project?.openTabs.find((t) => t !== project.activeFilePath) ??
    project?.files.find((f) => f.path !== project.activeFilePath)?.path ??
    null;
  const secondaryFile = project?.files.find((f) => f.path === secondaryTabPath) ?? null;

  useEffect(() => {
    if (!moreOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [moreOpen]);

  // Apply compiler diagnostic markers to Monaco model
  useEffect(() => {
    const monaco = monacoRef.current;
    const editor = editorRef.current;
    if (!monaco || !editor || !activeFile) return;

    const model = editor.getModel();
    if (!model) return;

    const fileDiagnostics = diagnostics.filter(
      (d) => d.file === activeFile.path || activeFile.path.endsWith(d.file)
    );

    const markers: monacoEditor.editor.IMarkerData[] = fileDiagnostics.map((d) => ({
      severity:
        d.severity === 'warning'
          ? monaco.MarkerSeverity.Warning
          : monaco.MarkerSeverity.Error,
      startLineNumber: Math.max(1, d.line),
      startColumn: Math.max(1, d.column),
      endLineNumber: Math.max(1, d.line),
      endColumn: Math.max(1, d.column + 10),
      message: d.message,
      source: 'javac',
    }));

    monaco.editor.setModelMarkers(model, 'devspace-javac', markers);
  }, [diagnostics, activeFile?.path]);

  // Toggle Vim keybindings dynamically
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    if (vimModeRef.current) {
      vimModeRef.current.dispose();
      vimModeRef.current = null;
    }

    if (settings.vimMode && vimStatusRef.current) {
      vimModeRef.current = initVimMode(editor, vimStatusRef.current);
    }

    return () => {
      if (vimModeRef.current) {
        vimModeRef.current.dispose();
        vimModeRef.current = null;
      }
    };
  }, [settings.vimMode, activeFile?.path]);

  // External snippet insertion, error navigation, and format document events
  useEffect(() => {
    const onInsertCode = (e: Event) => {
      const code = (e as CustomEvent<string>).detail;
      const editor = editorRef.current;
      if (!editor || !code) return;
      const selection = editor.getSelection();
      if (selection) {
        editor.executeEdits('devspace-snippet', [
          { range: selection, text: code, forceMoveMarkers: true },
        ]);
        editor.focus();
      }
    };
    const onRevealLine = (e: Event) => {
      const { line, column } = (
        e as CustomEvent<{ file: string; line: number; column: number }>
      ).detail;
      setTimeout(() => {
        const editor = editorRef.current;
        if (!editor) return;
        const lineNumber = Math.max(1, line || 1);
        const col = Math.max(1, column || 1);
        editor.revealLineInCenter(lineNumber);
        editor.setPosition({ lineNumber, column: col });
        editor.focus();
      }, 60);
    };
    const onFormat = () => {
      editorRef.current?.getAction('editor.action.formatDocument')?.run();
    };
    const onOrganizeImports = () => {
      const proj = useWorkspaceStore.getState().getActiveProject();
      if (!proj || !proj.activeFilePath?.endsWith('.java')) return;
      const file = proj.files.find((f) => f.path === proj.activeFilePath);
      if (!file) return;
      const organized = organizeJavaImports(file.content, proj.files);
      if (organized !== file.content) {
        useWorkspaceStore.getState().updateFileContent(file.path, organized);
        useUIStore.getState().addToast('Organized Java imports', 'success');
      }
    };
    const onOpenAndReveal = (e: Event) => {
      const { file, line, column } = (
        e as CustomEvent<{ file: string; line: number; column: number }>
      ).detail;
      useWorkspaceStore.getState().setActiveFile(file);
      setTimeout(() => {
        const editor = editorRef.current;
        if (!editor) return;
        const lineNumber = Math.max(1, line || 1);
        const col = Math.max(1, column || 1);
        editor.revealLineInCenter(lineNumber);
        editor.setPosition({ lineNumber, column: col });
        editor.focus();
      }, 80);
    };
    window.addEventListener('devspace:insert-code', onInsertCode);
    window.addEventListener('devspace:reveal-line', onRevealLine);
    window.addEventListener('devspace:format-document', onFormat);
    window.addEventListener('devspace:organize-imports', onOrganizeImports);
    window.addEventListener('devspace:open-and-reveal', onOpenAndReveal);
    return () => {
      window.removeEventListener('devspace:insert-code', onInsertCode);
      window.removeEventListener('devspace:reveal-line', onRevealLine);
      window.removeEventListener('devspace:format-document', onFormat);
      window.removeEventListener('devspace:organize-imports', onOrganizeImports);
      window.removeEventListener('devspace:open-and-reveal', onOpenAndReveal);
    };
  }, []);

  // Render debugger breakpoint gutter dots and current paused execution line
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco || !activeFile) return;

    const decos: monacoEditor.editor.IModelDeltaDecoration[] = [];

    for (const bp of breakpoints) {
      if (bp.file === activeFile.path) {
        decos.push({
          range: new monaco.Range(bp.line, 1, bp.line, 1),
          options: {
            isWholeLine: false,
            glyphMarginClassName: 'devspace-breakpoint-glyph',
            glyphMarginHoverMessage: { value: `Breakpoint at line ${bp.line}` },
          },
        });
      }
    }

    if (pausedLocation && pausedLocation.file === activeFile.path) {
      decos.push({
        range: new monaco.Range(pausedLocation.line, 1, pausedLocation.line, 1),
        options: {
          isWholeLine: true,
          className: 'devspace-debug-current-line',
          glyphMarginClassName: 'devspace-debug-current-glyph',
        },
      });
    }

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, decos);
  }, [breakpoints, pausedLocation, activeFile?.path]);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
    configureMonaco(monaco);
    monaco.editor.setTheme(settings.theme === 'dark' ? 'devspace-dark' : 'devspace-light');

    // Toggle breakpoints by clicking the Monaco glyph margin or line numbers
    editor.onMouseDown((e) => {
      if (
        (e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
          e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS) &&
        e.target.position
      ) {
        const currentPath = useWorkspaceStore.getState().getActiveProject()?.activeFilePath;
        if (currentPath && currentPath.endsWith('.java')) {
          toggleBreakpoint(currentPath, e.target.position.lineNumber);
        }
      }
    });

    if (settings.vimMode && vimStatusRef.current) {
      vimModeRef.current = initVimMode(editor, vimStatusRef.current);
    }
  };

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(
        settings.theme === 'dark' ? 'devspace-dark' : 'devspace-light'
      );
    }
  }, [settings.theme]);

  const handleFormat = () => {
    editorRef.current?.getAction('editor.action.formatDocument')?.run();
  };

  if (!project) return null;

  const monacoTheme = settings.theme === 'dark' ? 'devspace-dark' : 'devspace-light';
  const sharedEditorOptions: monacoEditor.editor.IStandaloneEditorConstructionOptions = {
    fontSize: settings.fontSize,
    lineHeight: settings.lineHeight,
    fontFamily: settings.fontFamily,
    tabSize: settings.tabSize,
    minimap: { enabled: settings.minimap },
    wordWrap: settings.wordWrap,
    lineNumbers: settings.lineNumbers,
    glyphMargin: true,
    automaticLayout: true,
    smoothScrolling: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'off',
    renderLineHighlight: 'line',
    folding: true,
    multiCursorModifier: 'alt',
    formatOnPaste: true,
    scrollBeyondLastLine: false,
    padding: { top: 10, bottom: 10 },
  };

  return (
    <div className="flex h-full flex-col bg-bg-editor">
      {/* Compact Editor Tabs + Minimal Editor Toolbar */}
      <div className="flex h-8.5 shrink-0 items-center justify-between border-b border-border-subtle bg-bg-secondary">
        <div className="flex h-full items-center overflow-x-auto">
          {project.openTabs.map((tabPath) => {
            const fileName = tabPath.split('/').pop() || tabPath;
            const isActive = project.activeFilePath === tabPath;
            const isJava = fileName.endsWith('.java');
            const isModified = isActive && saveStatus === 'unsaved';

            return (
              <div
                key={tabPath}
                onClick={() => setActiveFile(tabPath)}
                title={tabPath}
                className={cn(
                  'group relative flex h-full items-center gap-1.5 border-r border-border-subtle px-2.5 py-1.5 text-xs cursor-pointer select-none transition-colors duration-100',
                  isActive
                    ? 'bg-bg-editor text-text-primary'
                    : 'bg-bg-secondary text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                )}
              >
                {isActive && (
                  <span className="absolute inset-x-0 top-0 h-[1.5px] bg-accent-primary" />
                )}
                {isJava ? (
                  <FileCode2 className="h-3.5 w-3.5 text-accent-primary/80 shrink-0" />
                ) : (
                  <FileText className="h-3.5 w-3.5 text-text-muted shrink-0" />
                )}
                <span className="max-w-[140px] truncate">{fileName}</span>
                {isModified && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-accent-primary shrink-0"
                    title="Unsaved changes"
                  />
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tabPath);
                  }}
                  aria-label={`Close ${fileName}`}
                  className="ml-0.5 rounded p-0.5 text-text-muted opacity-0 group-hover:opacity-100 hover:bg-bg-active hover:text-text-primary transition-opacity"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Focused Editor Toolbar: Language, Format, Split Editor, More */}
        {activeFile && (
          <div className="flex items-center gap-1 px-2 shrink-0">
            <div ref={vimStatusRef} className="font-mono text-[10px] text-accent-primary mr-1" />
            <span className="hidden sm:inline font-mono text-[10px] uppercase text-text-muted px-1">
              {activeFile.language}
            </span>
            <button
              onClick={handleFormat}
              title="Format document"
              className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary transition-colors duration-100"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={toggleSplitEditor}
              title={splitEditorOpen ? 'Close split editor' : 'Split editor'}
              className={cn(
                'rounded p-1 transition-colors duration-100',
                splitEditorOpen
                  ? 'bg-accent-subtle text-accent-primary'
                  : 'text-text-muted hover:bg-bg-hover hover:text-text-primary'
              )}
            >
              <Columns2 className="h-3.5 w-3.5" />
            </button>

            <div className="relative" ref={moreRef}>
              <button
                onClick={() => setMoreOpen((o) => !o)}
                title="Editor options"
                className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary transition-colors duration-100"
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>

              {moreOpen && (
                <div className="animate-stackly-dropdown absolute right-0 top-7 z-40 w-40 rounded-md border border-border-default bg-bg-elevated p-1 shadow-xl">
                  <button
                    onClick={() => updateSettings({ vimMode: !settings.vimMode })}
                    data-testid="toggle-vim"
                    className="flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-xs text-text-primary hover:bg-bg-hover"
                  >
                    <span className="flex items-center gap-1.5">
                      <Keyboard className="h-3.5 w-3.5 text-text-secondary" />
                      Vim Mode
                    </span>
                    <span className="font-mono text-[10px] text-accent-primary">
                      {settings.vimMode ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <button
                    onClick={() => updateSettings({ minimap: !settings.minimap })}
                    className="flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-xs text-text-primary hover:bg-bg-hover"
                  >
                    <span className="flex items-center gap-1.5">
                      <MapIcon className="h-3.5 w-3.5 text-text-secondary" />
                      Minimap
                    </span>
                    <span className="font-mono text-[10px] text-accent-primary">
                      {settings.minimap ? 'ON' : 'OFF'}
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      updateSettings({
                        wordWrap: settings.wordWrap === 'on' ? 'off' : 'on',
                      })
                    }
                    className="flex w-full items-center justify-between rounded-[4px] px-2 py-1.5 text-xs text-text-primary hover:bg-bg-hover"
                  >
                    <span className="flex items-center gap-1.5">
                      <WrapText className="h-3.5 w-3.5 text-text-secondary" />
                      Word Wrap
                    </span>
                    <span className="font-mono text-[10px] text-accent-primary">
                      {settings.wordWrap === 'on' ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Monaco Editor Surface (Single or Split) */}
      <div className="flex-1 min-h-0 flex">
        {activeFile ? (
          <>
            <div className={cn('h-full min-w-0', splitEditorOpen && secondaryFile ? 'w-1/2 border-r border-border-subtle' : 'w-full')}>
              <Editor
                path={activeFile.path}
                language={activeFile.language}
                value={activeFile.content}
                theme={monacoTheme}
                beforeMount={configureMonaco}
                onMount={handleMount}
                onChange={(val) => {
                  if (val !== undefined) {
                    updateFileContent(activeFile.path, val);
                  }
                }}
                options={sharedEditorOptions}
              />
            </div>

            {splitEditorOpen && secondaryFile && (
              <div className="w-1/2 h-full min-w-0 flex flex-col">
                <div className="flex h-6 shrink-0 items-center justify-between border-b border-border-subtle bg-bg-secondary px-2.5 text-[11px] font-mono text-text-secondary">
                  <span className="truncate">{secondaryFile.path}</span>
                  <button
                    onClick={toggleSplitEditor}
                    className="text-text-muted hover:text-text-primary"
                    title="Close split view"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="flex-1 min-h-0">
                  <Editor
                    path={`split://${secondaryFile.path}`}
                    language={secondaryFile.language}
                    value={secondaryFile.content}
                    theme={monacoTheme}
                    beforeMount={configureMonaco}
                    onChange={(val) => {
                      if (val !== undefined) {
                        updateFileContent(secondaryFile.path, val);
                      }
                    }}
                    options={sharedEditorOptions}
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          /* Minimalist Empty State */
          <div className="flex h-full w-full flex-col items-center justify-center gap-5 bg-bg-editor text-text-secondary select-none">
            <StacklyLogo variant="mark" size="md" className="opacity-75" />
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-8">
                <span className="text-text-secondary">Open file</span>
                <kbd>⌘P</kbd>
              </div>
              <div className="flex items-center justify-between gap-8">
                <span className="text-text-secondary">Save</span>
                <kbd>⌘S</kbd>
              </div>
              <div className="flex items-center justify-between gap-8">
                <span className="text-text-secondary">Run</span>
                <kbd>⌘↵</kbd>
              </div>
              <div className="flex items-center justify-between gap-8">
                <span className="text-text-secondary">Command palette</span>
                <kbd>⌘⇧P</kbd>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
