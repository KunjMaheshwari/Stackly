import { create } from 'zustand';
import {
  CompilerDiagnostic,
  ExecutionAction,
  ExecutionMetrics,
  Project,
  TestResultItem,
  WSServerMessage,
} from '@devspace/shared';
import { fetchServerHealth, getExecutionWebSocketUrl, ServerHealth } from '@/lib/api';
import { generateId } from '@/lib/utils';

type TerminalWriter = (chunk: string) => void;

export interface ExecutionHistoryEntry {
  id: string;
  timestamp: number;
  projectName: string;
  action: ExecutionAction;
  testFilter?: string;
  durationMs: number;
  exitCode: number | null;
  timedOut?: boolean;
  killed?: boolean;
  passedTests: number;
  failedTests: number;
}

interface ExecutionState {
  isRunning: boolean;
  activeAction: ExecutionAction | null;
  jobId: string | null;
  runtimeMode: 'docker' | 'local' | null;
  outputLog: string;
  diagnostics: CompilerDiagnostic[];
  testResults: TestResultItem[];
  metrics: ExecutionMetrics | null;
  history: ExecutionHistoryEntry[];
  health: ServerHealth | null;

  checkHealth: () => Promise<void>;
  registerTerminalWriter: (writer: TerminalWriter | null) => void;
  runAction: (
    action: ExecutionAction,
    project: Project,
    options?: { mainClass?: string; testFilter?: string }
  ) => void;
  sendStdin: (data: string) => void;
  stopExecution: () => void;
  clearOutput: () => void;
  clearHistory: () => void;
}

let activeWs: WebSocket | null = null;
let terminalWriter: TerminalWriter | null = null;

const MAX_OUTPUT_LOG_CHARS = 200_000;

function appendBoundedLog(current: string, chunk: string): string {
  const combined = current + chunk;
  if (combined.length <= MAX_OUTPUT_LOG_CHARS) return combined;
  return (
    '... [Earlier output truncated to preserve browser memory] ...\n' +
    combined.slice(combined.length - MAX_OUTPUT_LOG_CHARS)
  );
}

function writeToTerminal(text: string) {
  if (terminalWriter) {
    terminalWriter(text);
  }
}

export const useExecutionStore = create<ExecutionState>((set, get) => ({
  isRunning: false,
  activeAction: null,
  jobId: null,
  runtimeMode: null,
  outputLog: '',
  diagnostics: [],
  testResults: [],
  metrics: null,
  history: [],
  health: null,

  checkHealth: async () => {
    const health = await fetchServerHealth();
    set({
      health,
      runtimeMode: health?.capabilities.activeMode ?? null,
    });
  },

  registerTerminalWriter: (writer) => {
    terminalWriter = writer;
  },

  runAction: (action, project, options) => {
    if (activeWs) {
      try {
        activeWs.close();
      } catch {
        // ignore
      }
      activeWs = null;
    }

    const testFilter = options?.testFilter;
    let latestTests: TestResultItem[] = [];

    set({
      isRunning: true,
      activeAction: action,
      diagnostics: [],
      testResults: [],
      metrics: null,
    });

    const filterSuffix = testFilter ? ` [${testFilter}]` : '';
    const header = `\r\n\x1b[35m[DevSpace]\x1b[0m Starting ${action}${filterSuffix} for ${project.name}...\r\n`;
    writeToTerminal(header);
    set((s) => ({
      outputLog: s.outputLog + `\n[DevSpace] Starting ${action}${filterSuffix} for ${project.name}...\n`,
    }));

    const ws = new WebSocket(getExecutionWebSocketUrl());
    activeWs = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'start',
          action,
          buildTool: project.buildTool,
          mainClass: options?.mainClass,
          testFilter,
          files: project.files
            .filter((f) => !f.path.endsWith('/.gitkeep'))
            .map((f) => ({ path: f.path, content: f.content })),
        })
      );
    };

    ws.onmessage = (event) => {
      let msg: WSServerMessage;
      try {
        msg = JSON.parse(event.data) as WSServerMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'started':
          set({ jobId: msg.jobId, runtimeMode: msg.runtimeMode });
          writeToTerminal(`\x1b[90m$ ${msg.command} (${msg.runtimeMode})\x1b[0m\r\n`);
          set((s) => ({ outputLog: s.outputLog + `$ ${msg.command} (${msg.runtimeMode})\n` }));
          break;

        case 'stdout':
          writeToTerminal(msg.data.replace(/\r?\n/g, '\r\n'));
          set((s) => ({ outputLog: appendBoundedLog(s.outputLog, msg.data) }));
          break;

        case 'stderr':
          writeToTerminal(`\x1b[31m${msg.data.replace(/\r?\n/g, '\r\n')}\x1b[0m`);
          set((s) => ({ outputLog: appendBoundedLog(s.outputLog, msg.data) }));
          break;

        case 'diagnostics':
          set({ diagnostics: msg.diagnostics });
          break;

        case 'test-results':
          latestTests = msg.results;
          set({ testResults: msg.results });
          break;

        case 'exit': {
          const statusColor = msg.metrics.exitCode === 0 ? '\x1b[32m' : '\x1b[31m';
          const statusNote = msg.metrics.timedOut
            ? 'TIMED OUT'
            : msg.metrics.killed
              ? 'TERMINATED'
              : `exit code ${msg.metrics.exitCode}`;
          writeToTerminal(
            `\r\n${statusColor}[DevSpace] Process finished (${statusNote}) in ${msg.metrics.durationMs}ms\x1b[0m\r\n`
          );

          const entry: ExecutionHistoryEntry = {
            id: generateId(),
            timestamp: Date.now(),
            projectName: project.name,
            action,
            testFilter,
            durationMs: msg.metrics.durationMs,
            exitCode: msg.metrics.exitCode,
            timedOut: msg.metrics.timedOut,
            killed: msg.metrics.killed,
            passedTests: latestTests.filter((t) => t.status === 'passed').length,
            failedTests: latestTests.filter((t) => t.status === 'failed').length,
          };

          set((s) => ({
            isRunning: false,
            activeAction: null,
            jobId: null,
            metrics: msg.metrics,
            history: [entry, ...s.history].slice(0, 15),
            outputLog:
              s.outputLog +
              `\n[DevSpace] Process finished (${statusNote}) in ${msg.metrics.durationMs}ms\n`,
          }));
          ws.close();
          if (activeWs === ws) activeWs = null;
          break;
        }

        case 'error':
          writeToTerminal(`\r\n\x1b[31m[DevSpace Error] ${msg.message}\x1b[0m\r\n`);
          set((s) => ({
            isRunning: false,
            activeAction: null,
            jobId: null,
            outputLog: s.outputLog + `\n[DevSpace Error] ${msg.message}\n`,
          }));
          ws.close();
          if (activeWs === ws) activeWs = null;
          break;
      }
    };

    ws.onerror = () => {
      writeToTerminal(
        `\r\n\x1b[31m[DevSpace] Could not connect to execution server. Ensure backend is running on port 4000.\x1b[0m\r\n`
      );
      set({ isRunning: false, activeAction: null, jobId: null });
    };

    ws.onclose = () => {
      if (get().isRunning) {
        set({ isRunning: false, activeAction: null, jobId: null });
      }
      if (activeWs === ws) activeWs = null;
    };
  },

  sendStdin: (data) => {
    if (activeWs && activeWs.readyState === WebSocket.OPEN) {
      activeWs.send(JSON.stringify({ type: 'stdin', data }));
    }
  },

  stopExecution: () => {
    if (activeWs && activeWs.readyState === WebSocket.OPEN) {
      activeWs.send(JSON.stringify({ type: 'kill' }));
      writeToTerminal('\r\n\x1b[33m[DevSpace] Stopping process...\x1b[0m\r\n');
    } else {
      set({ isRunning: false, activeAction: null, jobId: null });
    }
  },

  clearOutput: () => {
    set({ outputLog: '', diagnostics: [], testResults: [], metrics: null });
    writeToTerminal('\x1b[2J\x1b[H');
  },

  clearHistory: () => set({ history: [] }),
}));
