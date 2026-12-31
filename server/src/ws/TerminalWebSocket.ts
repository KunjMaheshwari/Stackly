import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import type { WSClientMessage, WSServerMessage } from '@devspace/shared';
import { jobManager, ActiveJob } from '../execution/ExecutionJobManager.js';
import { config } from '../config.js';

const wsStartSchema = z.object({
  type: z.literal('start'),
  action: z.enum([
    'compile',
    'run',
    'mvn-clean',
    'mvn-compile',
    'mvn-test',
    'mvn-clean-test',
    'gradle-build',
    'gradle-test',
  ]),
  buildTool: z.enum(['javac', 'maven', 'gradle']),
  mainClass: z.string().optional(),
  testFilter: z.string().optional(),
  files: z.array(z.object({ path: z.string().min(1), content: z.string() })).min(1),
});

function sendJson(ws: WebSocket, msg: WSServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function createTerminalWebSocketServer(): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 6 * 1024 * 1024, // 6 MB cap to prevent memory exhaustion
  });

  wss.on('connection', (ws) => {
    let currentJob: ActiveJob | null = null;

    ws.on('message', (raw) => {
      let msg: WSClientMessage;
      try {
        msg = JSON.parse(raw.toString('utf-8')) as WSClientMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid WebSocket JSON payload.' });
        return;
      }

      if (msg.type === 'start') {
        const parsed = wsStartSchema.safeParse(msg);
        if (!parsed.success) {
          sendJson(ws, { type: 'error', message: 'Invalid execution start payload.' });
          return;
        }
        if (currentJob) {
          currentJob.kill();
          currentJob = null;
        }

        currentJob = jobManager.startJob({
          action: parsed.data.action,
          buildTool: parsed.data.buildTool,
          mainClass: parsed.data.mainClass,
          testFilter: parsed.data.testFilter,
          files: parsed.data.files,
          onStarted: (info) => {
            sendJson(ws, {
              type: 'started',
              jobId: info.jobId,
              runtimeMode: info.runtimeMode,
              command: info.command,
            });
          },
          onStdout: (data) => sendJson(ws, { type: 'stdout', data }),
          onStderr: (data) => sendJson(ws, { type: 'stderr', data }),
          onDiagnostics: (diagnostics) => sendJson(ws, { type: 'diagnostics', diagnostics }),
          onTestResults: (results) => sendJson(ws, { type: 'test-results', results }),
          onExit: (metrics) => {
            currentJob = null;
            sendJson(ws, { type: 'exit', metrics });
          },
          onError: (message) => {
            currentJob = null;
            sendJson(ws, { type: 'error', message });
          },
        });
      } else if (msg.type === 'stdin') {
        if (currentJob) {
          currentJob.writeStdin(msg.data);
        }
      } else if (msg.type === 'kill') {
        if (currentJob) {
          currentJob.kill();
        }
      }
    });

    ws.on('close', () => {
      if (currentJob) {
        currentJob.kill();
        currentJob = null;
      }
    });
  });

  return wss;
}
