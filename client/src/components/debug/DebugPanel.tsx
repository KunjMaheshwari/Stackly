import React, { useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  ArrowDownToLine,
  ArrowUpFromLine,
  Square,
  Plus,
  X,
  Circle,
  Bug,
} from 'lucide-react';
import { useDebugStore } from '@/store/useDebugStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { Button } from '@/components/ui/Button';

export const DebugPanel: React.FC = () => {
  const {
    status,
    breakpoints,
    pausedLocation,
    frames,
    variables,
    watches,
    debugError,
    startDebugging,
    continueDebug,
    pauseDebug,
    stepOver,
    stepInto,
    stepOut,
    stopDebug,
    toggleBreakpoint,
    addWatch,
    removeWatch,
  } = useDebugStore();
  const { getActiveProject } = useWorkspaceStore();
  const [watchInput, setWatchInput] = useState('');

  const project = getActiveProject();
  const isPaused = status === 'paused';
  const isActive = status !== 'idle';

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!watchInput.trim()) return;
    addWatch(watchInput.trim());
    setWatchInput('');
  };

  const jumpToLocation = (file: string, line: number) => {
    window.dispatchEvent(
      new CustomEvent('devspace:open-and-reveal', {
        detail: { file, line, column: 1 },
      })
    );
  };

  return (
    <div className="flex h-full flex-col text-xs select-none">
      {/* Compact Debug Toolbar */}
      <div className="flex items-center justify-between gap-1 border-b border-border-subtle px-2.5 py-2 bg-bg-panel">
        {!isActive ? (
          <Button
            variant="primary"
            size="xs"
            disabled={!project}
            onClick={() => project && startDebugging(project)}
            data-testid="debug-panel-launch"
            className="w-full"
          >
            <Bug className="h-3 w-3" />
            Launch JDWP Debugger
          </Button>
        ) : (
          <div className="flex items-center gap-1 w-full justify-between">
            <div className="flex items-center gap-0.5">
              <button
                onClick={continueDebug}
                disabled={!isPaused}
                title="Continue"
                className="rounded p-1 text-status-success hover:bg-bg-hover disabled:opacity-35"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
              </button>
              <button
                onClick={pauseDebug}
                disabled={isPaused}
                title="Pause"
                className="rounded p-1 text-text-secondary hover:bg-bg-hover disabled:opacity-35"
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={stepOver}
                disabled={!isPaused}
                title="Step Over"
                className="rounded p-1 text-text-primary hover:bg-bg-hover disabled:opacity-35"
              >
                <StepForward className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={stepInto}
                disabled={!isPaused}
                title="Step Into"
                className="rounded p-1 text-text-primary hover:bg-bg-hover disabled:opacity-35"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={stepOut}
                disabled={!isPaused}
                title="Step Out"
                className="rounded p-1 text-text-primary hover:bg-bg-hover disabled:opacity-35"
              >
                <ArrowUpFromLine className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              onClick={stopDebug}
              title="Stop Debugging"
              className="rounded p-1 text-status-error hover:bg-status-error/15"
            >
              <Square className="h-3 w-3 fill-current" />
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-border-subtle">
        {debugError && (
          <div
            role="alert"
            aria-live="assertive"
            className="p-2.5 bg-status-error/10 text-[11px] font-mono text-status-error"
          >
            {debugError}
          </div>
        )}

        {pausedLocation && (
          <div className="px-2.5 py-1.5 bg-accent-subtle text-[11px] font-mono text-accent-primary">
            Paused at {pausedLocation.className}.{pausedLocation.methodName}:{pausedLocation.line}
          </div>
        )}

        {/* Variables */}
        <section className="p-2.5 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Variables
          </div>
          {variables.length === 0 ? (
            <p className="text-[11px] text-text-muted">
              {isPaused ? 'No local variables in scope.' : 'Pause at a breakpoint to inspect locals.'}
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-[11px]">
              {variables.map((v) => (
                <li key={`${v.scope}-${v.name}`} className="flex items-center justify-between gap-2">
                  <span className="text-accent-primary truncate">{v.name}</span>
                  <span className="text-text-primary truncate">{v.value}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Watch Expressions */}
        <section className="p-2.5 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Watch
          </div>
          <form onSubmit={handleAddWatch} className="flex items-center gap-1">
            <input
              type="text"
              value={watchInput}
              onChange={(e) => setWatchInput(e.target.value)}
              placeholder="Add expression (e.g. sum * 2)"
              className="flex-1 rounded-[4px] border border-border-default bg-bg-primary px-2 py-1 font-mono text-[11px] text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
            <button
              type="submit"
              title="Add watch expression"
              className="rounded-[4px] border border-border-default bg-bg-panel p-1 text-text-secondary hover:text-text-primary"
            >
              <Plus className="h-3 w-3" />
            </button>
          </form>
          {watches.length > 0 && (
            <ul className="space-y-1 font-mono text-[11px] pt-1">
              {watches.map((w) => (
                <li key={w.expression} className="group flex items-center justify-between gap-2">
                  <span className="truncate text-text-secondary">{w.expression}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-text-primary">{w.value ?? '—'}</span>
                    <button
                      onClick={() => removeWatch(w.expression)}
                      className="text-text-muted opacity-0 group-hover:opacity-100 hover:text-status-error"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Call Stack */}
        <section className="p-2.5 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Call Stack
          </div>
          {frames.length === 0 ? (
            <p className="text-[11px] text-text-muted">No active stack frames.</p>
          ) : (
            <ul className="space-y-0.5">
              {frames.map((f) => (
                <li key={`${f.index}-${f.className}-${f.line}`}>
                  <button
                    onClick={() => jumpToLocation(f.file, f.line)}
                    className="flex w-full items-center justify-between gap-2 rounded-[4px] px-1.5 py-1 text-left font-mono text-[11px] hover:bg-bg-hover"
                  >
                    <span className="truncate text-text-primary">
                      {f.className}.{f.methodName}()
                    </span>
                    <span className="text-text-muted shrink-0">:{f.line}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Breakpoints */}
        <section className="p-2.5 space-y-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
            Breakpoints ({breakpoints.length})
          </div>
          {breakpoints.length === 0 ? (
            <p className="text-[11px] text-text-muted">
              Click the editor gutter to add a breakpoint.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {breakpoints.map((bp) => (
                <li
                  key={`${bp.file}:${bp.line}`}
                  className="group flex items-center justify-between gap-2 rounded-[4px] px-1.5 py-1 font-mono text-[11px] hover:bg-bg-hover"
                >
                  <button
                    onClick={() => jumpToLocation(bp.file, bp.line)}
                    className="flex items-center gap-1.5 min-w-0 text-left"
                  >
                    <Circle className="h-2.5 w-2.5 shrink-0 fill-status-error text-status-error" />
                    <span className="truncate text-text-primary">
                      {bp.file}:{bp.line}
                    </span>
                  </button>
                  <button
                    onClick={() => toggleBreakpoint(bp.file, bp.line)}
                    className="text-text-muted opacity-0 group-hover:opacity-100 hover:text-status-error"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
