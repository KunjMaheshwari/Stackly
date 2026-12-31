import type { Server as HttpServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { z } from 'zod';
import type { DebugClientMessage, DebugServerMessage } from '@devspace/shared';
import { JavaDebugSession } from '../debug/JavaDebugSession.js';
import { config } from '../config.js';

const launchSchema = z.object({
  type: z.literal('launch'),
  mainClass: z.string().optional(),
  files: z.array(z.object({ path: z.string().min(1), content: z.string() })).min(1),
  breakpoints: z
    .array(
      z.object({
        file: z.string().min(1),
        line: z.number().int().min(1),
        className: z.string().optional(),
      })
    )
    .default([]),
});

function sendJson(ws: WebSocket, msg: DebugServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

export function createDebugWebSocketServer(): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 6 * 1024 * 1024,
  });

  wss.on('connection', (ws) => {
    let session: JavaDebugSession | null = null;

    ws.on('message', (raw) => {
      let msg: DebugClientMessage;
      try {
        msg = JSON.parse(raw.toString('utf-8')) as DebugClientMessage;
      } catch {
        sendJson(ws, { type: 'error', message: 'Invalid Debug WebSocket JSON payload.' });
        return;
      }

      if (msg.type === 'launch') {
        const parsed = launchSchema.safeParse(msg);
        if (!parsed.success) {
          sendJson(ws, { type: 'error', message: 'Invalid debug launch payload.' });
          return;
        }
        if (session) {
          session.stop();
          session = null;
        }
        session = new JavaDebugSession({
          onMessage: (serverMsg) => sendJson(ws, serverMsg),
        });
        void session.launch(parsed.data);
      } else if (msg.type === 'continue') {
        session?.continue();
      } else if (msg.type === 'pause') {
        session?.pause();
      } else if (msg.type === 'step-over') {
        session?.stepOver();
      } else if (msg.type === 'step-into') {
        session?.stepInto();
      } else if (msg.type === 'step-out') {
        session?.stepOut();
      } else if (msg.type === 'set-breakpoint') {
        session?.setBreakpoint(msg.breakpoint);
      } else if (msg.type === 'remove-breakpoint') {
        session?.removeBreakpoint(msg.breakpoint);
      } else if (msg.type === 'evaluate') {
        void session?.evaluate(msg.expression);
      } else if (msg.type === 'stdin') {
        session?.writeStdin(msg.data);
      } else if (msg.type === 'stop') {
        session?.stop();
        session = null;
      }
    });

    ws.on('close', () => {
      if (session) {
        session.stop();
        session = null;
      }
    });
  });

  return wss;
}
