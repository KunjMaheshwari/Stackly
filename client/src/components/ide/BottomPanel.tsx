import React, { useMemo, useState } from 'react';
import {
  Terminal as TerminalIcon,
  FileOutput,
  AlertTriangle,
  FlaskConical,
  History,
  Trash2,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Square,
  ChevronDown,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { useExecutionStore } from '@/store/useExecutionStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { useUIStore, BottomPanelTab } from '@/store/useUIStore';
import { XTermView } from './XTermView';
import { Badge } from '@/components/ui/Badge';
import { cn, formatDuration, formatRelativeTime } from '@/lib/utils';

type TestStatusFilter = 'all' | 'passed' | 'failed' | 'skipped';

export const BottomPanel: React.FC = () => {
  const {
    outputLog,
    diagnostics,
    testResults,
    metrics,
    history,
    isRunning,
    clearOutput,
    clearHistory,
    stopExecution,
  } = useExecutionStore();
  const { getActiveProject, setActiveFile } = useWorkspaceStore();
  const { bottomPanelTab, setBottomPanelTab } = useUIStore();

  const [testFilter, setTestFilter] = useState<TestStatusFilter>('all');
  const [expandedTests, setExpandedTests] = useState<Record<number, boolean>>({});

  const project = getActiveProject();

  const tabs: Array<{ id: BottomPanelTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'terminal', label: 'Terminal', icon: <TerminalIcon className="h-3 w-3" /> },
    { id: 'output', label: 'Output', icon: <FileOutput className="h-3 w-3" /> },
    {
      id: 'problems',
      label: 'Problems',
      icon: <AlertTriangle className="h-3 w-3" />,
      count: diagnostics.length,
    },
    {
      id: 'tests',
      label: 'Test Results',
      icon: <FlaskConical className="h-3 w-3" />,
      count: testResults.length,
    },
    {
      id: 'history',
      label: 'History',
      icon: <History className="h-3 w-3" />,
      count: history.length,
    },
  ];

  const testSummary = useMemo(() => {
    const passed = testResults.filter((t) => t.status === 'passed').length;
    const failed = testResults.filter((t) => t.status === 'failed').length;
    const skipped = testResults.filter((t) => t.status === 'skipped').length;
    const totalDuration = testResults.reduce((acc, t) => acc + (t.durationMs ?? 0), 0);
    return { total: testResults.length, passed, failed, skipped, totalDuration };
  }, [testResults]);

  const filteredTests = useMemo(() => {
    if (testFilter === 'all') return testResults;
    return testResults.filter((t) => t.status === testFilter);
  }, [testResults, testFilter]);

  const navigateToTestSource = (className: string, methodName: string) => {
    if (!project) return;
    const expectedSuffix = `${className.replace(/\./g, '/')}.java`;
    const file = project.files.find(
      (f) => f.path.endsWith(expectedSuffix) || f.path.endsWith(`${className.split('.').pop()}.java`)
    );
    if (!file) return;
    const lines = file.content.split(/\r?\n/);
    const methodIdx = lines.findIndex((l) => l.includes(`${methodName}(`));
    window.dispatchEvent(
      new CustomEvent('devspace:open-and-reveal', {
        detail: { file: file.path, line: methodIdx >= 0 ? methodIdx + 1 : 1, column: 1 },
      })
    );
  };

  return (
    <div className="flex h-full flex-col bg-bg-editor border-t border-border-subtle">
      {/* Compact Panel Tab Strip */}
      <div className="flex h-8 shrink-0 items-center justify-between border-b border-border-subtle bg-bg-secondary px-2 select-none">
        <div className="flex items-center gap-0.5 overflow-x-auto">
          {tabs.map((tab) => {
            const active = bottomPanelTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setBottomPanelTab(tab.id)}
                data-testid={`bottom-tab-${tab.id}`}
                className={cn(
                  'relative flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium transition-colors duration-100 shrink-0',
                  active
                    ? 'bg-bg-panel text-text-primary'
                    : 'text-text-secondary hover:bg-bg-hover hover:text-text-primary'
                )}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {tab.count !== undefined && tab.count > 0 && (
                  <span className="rounded bg-bg-primary px-1 py-0.2 font-mono text-[10px] text-text-secondary">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Unobtrusive Execution Status & Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {isRunning && (
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-accent-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-primary animate-pulse" />
              <span>Running</span>
              <button
                onClick={stopExecution}
                title="Terminate process"
                className="ml-1 rounded p-0.5 text-status-error hover:bg-status-error/15"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
              </button>
            </div>
          )}

          {metrics && !isRunning && (
            <div className="flex items-center gap-2 font-mono text-[11px] text-text-muted">
              <span>{formatDuration(metrics.durationMs)}</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1',
                  metrics.exitCode === 0
                    ? 'text-status-success'
                    : metrics.timedOut
                      ? 'text-status-warning'
                      : 'text-status-error'
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    metrics.exitCode === 0
                      ? 'bg-status-success'
                      : metrics.timedOut
                        ? 'bg-status-warning'
                        : 'bg-status-error'
                  )}
                />
                {metrics.timedOut
                  ? 'timeout'
                  : metrics.killed
                    ? 'stopped'
                    : `exit ${metrics.exitCode ?? '—'}`}
              </span>
            </div>
          )}

          <button
            onClick={bottomPanelTab === 'history' ? clearHistory : clearOutput}
            title={bottomPanelTab === 'history' ? 'Clear execution history' : 'Clear terminal & output'}
            data-testid="btn-clear-output"
            className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary transition-colors duration-100"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Panel Body */}
      <div className="flex-1 min-h-0 relative">
        <div className={cn('h-full', bottomPanelTab === 'terminal' ? 'block' : 'hidden')}>
          <XTermView />
        </div>

        {bottomPanelTab === 'output' && (
          <pre
            data-testid="output-log"
            className="h-full overflow-auto p-3 font-mono text-xs text-text-secondary whitespace-pre-wrap leading-relaxed"
          >
            {outputLog || 'No output yet.'}
          </pre>
        )}

        {bottomPanelTab === 'problems' && (
          <div className="h-full overflow-auto p-2">
            {diagnostics.length === 0 ? (
              <p className="p-4 text-center text-xs text-text-muted">No problems detected.</p>
            ) : (
              <ul className="space-y-1">
                {diagnostics.map((d, i) => (
                  <li key={i}>
                    <button
                      onClick={() => {
                        setActiveFile(d.file);
                        window.dispatchEvent(
                          new CustomEvent('devspace:reveal-line', {
                            detail: { file: d.file, line: d.line, column: d.column },
                          })
                        );
                      }}
                      className="flex w-full items-start gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-xs hover:bg-bg-hover transition-colors duration-100"
                    >
                      <AlertTriangle
                        className={cn(
                          'mt-0.5 h-3.5 w-3.5 shrink-0',
                          d.severity === 'error' ? 'text-status-error' : 'text-status-warning'
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-text-primary">{d.message}</div>
                        <div className="font-mono text-[11px] text-text-muted">
                          {d.file}:{d.line}:{d.column}
                        </div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {bottomPanelTab === 'tests' && (
          <div className="h-full overflow-auto p-2.5">
            {testResults.length === 0 ? (
              <p className="p-4 text-center text-xs text-text-muted">
                Run Maven or Gradle tests to inspect TestNG / JUnit results here.
              </p>
            ) : (
              <div className="space-y-2.5">
                {/* Summary & Filter Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <Badge>{testSummary.total} total</Badge>
                    <Badge variant="success">{testSummary.passed} passed</Badge>
                    {testSummary.failed > 0 && (
                      <Badge variant="danger">{testSummary.failed} failed</Badge>
                    )}
                    {testSummary.skipped > 0 && (
                      <Badge variant="warning">{testSummary.skipped} skipped</Badge>
                    )}
                    <span className="font-mono text-[11px] text-text-muted ml-1">
                      {formatDuration(testSummary.totalDuration)}
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {(['all', 'passed', 'failed', 'skipped'] as TestStatusFilter[]).map((f) => (
                      <button
                        key={f}
                        onClick={() => setTestFilter(f)}
                        className={cn(
                          'rounded px-2 py-0.5 text-[10px] font-medium capitalize transition-colors',
                          testFilter === f
                            ? 'bg-accent-subtle text-accent-primary'
                            : 'text-text-muted hover:text-text-primary'
                        )}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle bg-bg-secondary">
                  {filteredTests.map((t, i) => {
                    const hasDetails = Boolean(t.errorMessage || t.stackTrace);
                    const isExpanded = Boolean(expandedTests[i]);
                    return (
                      <li key={i} className="px-3 py-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {hasDetails ? (
                              <button
                                onClick={() =>
                                  setExpandedTests((prev) => ({ ...prev, [i]: !prev[i] }))
                                }
                                className="text-text-muted hover:text-text-primary"
                                aria-label="Toggle stack trace"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                              </button>
                            ) : (
                              <span className="w-3.5 shrink-0" />
                            )}
                            {t.status === 'passed' && (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-status-success" />
                            )}
                            {t.status === 'failed' && (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-status-error" />
                            )}
                            {t.status === 'skipped' && (
                              <MinusCircle className="h-3.5 w-3.5 shrink-0 text-status-warning" />
                            )}
                            <span className="truncate font-mono text-text-primary">
                              {t.className}.{t.methodName}
                            </span>
                            {t.suiteName && (
                              <Badge variant="default" className="hidden md:inline-flex shrink-0">
                                {t.suiteName}
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {t.durationMs !== undefined && (
                              <span className="font-mono text-[11px] text-text-muted">
                                {formatDuration(t.durationMs)}
                              </span>
                            )}
                            <button
                              onClick={() => navigateToTestSource(t.className, t.methodName)}
                              title="Open test method in editor"
                              className="rounded p-0.5 text-text-muted hover:bg-bg-hover hover:text-accent-primary"
                            >
                              <ExternalLink className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        {t.errorMessage && (
                          <div className="mt-1.5 ml-5 text-[11px] font-mono text-status-error">
                            {t.errorMessage}
                          </div>
                        )}

                        {isExpanded && t.stackTrace && (
                          <pre className="mt-1.5 ml-5 max-h-48 overflow-auto rounded bg-status-error/10 p-2 font-mono text-[10px] text-status-error">
                            {t.stackTrace}
                          </pre>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {bottomPanelTab === 'history' && (
          <div className="h-full overflow-auto p-2.5">
            {history.length === 0 ? (
              <p className="p-4 text-center text-xs text-text-muted">
                No execution history yet. Run code or tests to record runs.
              </p>
            ) : (
              <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle bg-bg-secondary text-xs">
                {history.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full shrink-0',
                          entry.exitCode === 0 ? 'bg-status-success' : 'bg-status-error'
                        )}
                      />
                      <span className="text-text-primary">{entry.action}</span>
                      {entry.testFilter && (
                        <span className="truncate text-accent-primary">[{entry.testFilter}]</span>
                      )}
                      {entry.passedTests + entry.failedTests > 0 && (
                        <span className="text-text-muted">
                          ({entry.passedTests}P / {entry.failedTests}F)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-text-muted shrink-0">
                      <span>{formatDuration(entry.durationMs)}</span>
                      <span>exit {entry.exitCode ?? '—'}</span>
                      <span>{formatRelativeTime(entry.timestamp)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
