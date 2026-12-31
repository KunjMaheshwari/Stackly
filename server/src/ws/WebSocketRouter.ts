import type { Server as HttpServer, IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import type { WebSocket } from 'ws';
import { config } from '../config.js';
import { createTerminalWebSocketServer } from './TerminalWebSocket.js';
import { createDebugWebSocketServer } from './DebugWebSocket.js';
import { createLspWebSocketServer } from '../lsp/JavaLanguageServerBridge.js';

const MAX_WS_CONNECTIONS_PER_IP = 12;
const WS_IDLE_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

export function attachAllWebSockets(server: HttpServer): void {
  const executeWss = createTerminalWebSocketServer();
  const debugWss = createDebugWebSocketServer();
  const lspWss = createLspWebSocketServer();
  const ipCounts = new Map<string, number>();

  const trackSocket = (ws: WebSocket, ip: string) => {
    ipCounts.set(ip, (ipCounts.get(ip) ?? 0) + 1);
    let idleTimer = setTimeout(() => {
      ws.close(1000, 'Idle timeout');
    }, WS_IDLE_TIMEOUT_MS);

    ws.on('message', () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        ws.close(1000, 'Idle timeout');
      }, WS_IDLE_TIMEOUT_MS);
    });

    ws.on('close', () => {
      clearTimeout(idleTimer);
      const next = (ipCounts.get(ip) ?? 1) - 1;
      if (next <= 0) ipCounts.delete(ip);
      else ipCounts.set(ip, next);
    });
  };

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (config.nodeEnv === 'production') {
      const origin = request.headers.origin;
      if (!origin || origin !== config.clientOrigin) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    const ip =
      (request.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      request.socket.remoteAddress ||
      'unknown';

    if ((ipCounts.get(ip) ?? 0) >= MAX_WS_CONNECTIONS_PER_IP) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
      socket.destroy();
      return;
    }

    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws/execute') {
      executeWss.handleUpgrade(request, socket, head, (ws) => {
        trackSocket(ws, ip);
        executeWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/debug') {
      debugWss.handleUpgrade(request, socket, head, (ws) => {
        trackSocket(ws, ip);
        debugWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/lsp') {
      lspWss.handleUpgrade(request, socket, head, (ws) => {
        trackSocket(ws, ip);
        lspWss.emit('connection', ws, request);
      });
    } else {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
    }
  });
}
