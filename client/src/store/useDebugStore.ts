import { create } from 'zustand';
import {
  DebugBreakpoint,
  DebugServerMessage,
  DebugStackFrame,
  DebugVariable,
  Project,
} from '@devspace/shared';

export interface WatchEntry {
  expression: string;
  value?: string;
  error?: string;
}

interface DebugState {
  status: 'idle' | 'running' | 'paused';
  sessionId: string | null;
  breakpoints: DebugBreakpoint[];
  pausedLocation: {
    file: string;
    line: number;
    className: string;
    methodName: string;
  } | null;
  frames: DebugStackFrame[];
  variables: DebugVariable[];
  watches: WatchEntry[];
  debugError: string | null;

  toggleBreakpoint: (file: string, line: number) => void;
  clearBreakpoints: () => void;
  startDebugging: (project: Project) => void;
  continueDebug: () => void;
  pauseDebug: () => void;
  stepOver: () => void;
  stepInto: () => void;
  stepOut: () => void;
  stopDebug: () => void;
  addWatch: (expression: string) => void;
  removeWatch: (expression: string) => void;
}

let debugWs: WebSocket | null = null;

function getDebugWebSocketUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/debug`;
}

function sendDebugMsg(payload: object) {
  if (debugWs && debugWs.readyState === WebSocket.OPEN) {
    debugWs.send(JSON.stringify(payload));
  }
}

export const useDebugStore = create<DebugState>((set, get) => ({
  status: 'idle',
  sessionId: null,
  breakpoints: [],
  pausedLocation: null,
  frames: [],
  variables: [],
  watches: [],
  debugError: null,

  toggleBreakpoint: (file, line) => {
    const existing = get().breakpoints.find((b) => b.file === file && b.line === line);
    if (existing) {
      set((s) => ({
        breakpoints: s.breakpoints.filter((b) => !(b.file === file && b.line === line)),
      }));
      sendDebugMsg({ type: 'remove-breakpoint', breakpoint: { file, line } });
    } else {
      const bp: DebugBreakpoint = { file, line };
      set((s) => ({ breakpoints: [...s.breakpoints, bp] }));
      sendDebugMsg({ type: 'set-breakpoint', breakpoint: bp });
    }
  },

  clearBreakpoints: () => {
    for (const bp of get().breakpoints) {
      sendDebugMsg({ type: 'remove-breakpoint', breakpoint: bp });
    }
    set({ breakpoints: [] });
  },

  startDebugging: (project) => {
    if (debugWs) {
      try {
        debugWs.close();
      } catch {
        // ignore
      }
      debugWs = null;
    }

    set({
      status: 'running',
      sessionId: null,
      pausedLocation: null,
      frames: [],
      variables: [],
      debugError: null,
    });

    const ws = new WebSocket(getDebugWebSocketUrl());
    debugWs = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'launch',
          files: project.files
            .filter((f) => !f.path.endsWith('/.gitkeep'))
            .map((f) => ({ path: f.path, content: f.content })),
          breakpoints: get().breakpoints,
        })
      );
    };

    ws.onmessage = (event) => {
      let msg: DebugServerMessage;
      try {
        msg = JSON.parse(event.data) as DebugServerMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'launched':
          set({ sessionId: msg.sessionId, status: 'running' });
          break;

        case 'paused':
          set({
            status: 'paused',
            pausedLocation: {
              file: msg.file,
              line: msg.line,
              className: msg.className,
              methodName: msg.methodName,
            },
            frames: msg.frames,
            variables: msg.variables,
          });
          window.dispatchEvent(
            new CustomEvent('devspace:open-and-reveal', {
              detail: { file: msg.file, line: msg.line, column: 1 },
            })
          );
          // Re-evaluate all watch expressions when paused
          for (const w of get().watches) {
            sendDebugMsg({ type: 'evaluate', expression: w.expression });
          }
          break;

        case 'resumed':
          set({ status: 'running', pausedLocation: null });
          break;

        case 'evaluated':
          set((s) => ({
            watches: s.watches.map((w) =>
              w.expression === msg.result.expression
                ? {
                    expression: w.expression,
                    value: msg.result.value,
                    error: msg.result.error,
                  }
                : w
            ),
          }));
          break;

        case 'error':
          set({ status: 'idle', debugError: msg.message, pausedLocation: null });
          ws.close();
          if (debugWs === ws) debugWs = null;
          break;

        case 'terminated':
          set({
            status: 'idle',
            sessionId: null,
            pausedLocation: null,
            frames: [],
            variables: [],
          });
          ws.close();
          if (debugWs === ws) debugWs = null;
          break;
      }
    };

    ws.onerror = () => {
      set({
        status: 'idle',
        debugError: 'Failed to connect to JDWP debug server (/ws/debug).',
      });
    };

    ws.onclose = () => {
      if (get().status !== 'idle') {
        set({ status: 'idle', sessionId: null, pausedLocation: null });
      }
      if (debugWs === ws) debugWs = null;
    };
  },

  continueDebug: () => sendDebugMsg({ type: 'continue' }),
  pauseDebug: () => sendDebugMsg({ type: 'pause' }),
  stepOver: () => sendDebugMsg({ type: 'step-over' }),
  stepInto: () => sendDebugMsg({ type: 'step-into' }),
  stepOut: () => sendDebugMsg({ type: 'step-out' }),
  stopDebug: () => {
    sendDebugMsg({ type: 'stop' });
    set({
      status: 'idle',
      sessionId: null,
      pausedLocation: null,
      frames: [],
      variables: [],
    });
  },

  addWatch: (expression) => {
    const trimmed = expression.trim();
    if (!trimmed) return;
    if (!get().watches.some((w) => w.expression === trimmed)) {
      set((s) => ({ watches: [...s.watches, { expression: trimmed }] }));
    }
    if (get().status === 'paused') {
      sendDebugMsg({ type: 'evaluate', expression: trimmed });
    }
  },

  removeWatch: (expression) => {
    set((s) => ({ watches: s.watches.filter((w) => w.expression !== expression) }));
  },
}));
