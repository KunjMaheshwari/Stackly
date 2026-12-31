import type { Server as HttpServer, IncomingMessage } from 'http';
import type { Duplex } from 'stream';
import { config } from '../config.js';
import { createTerminalWebSocketServer } from './TerminalWebSocket.js';
import { createDebugWebSocketServer } from './DebugWebSocket.js';
import { createLspWebSocketServer } from '../lsp/JavaLanguageServerBridge.js';

export function attachAllWebSockets(server: HttpServer): void {
  const executeWss = createTerminalWebSocketServer();
  const debugWss = createDebugWebSocketServer();
  const lspWss = createLspWebSocketServer();

  server.on('upgrade', (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (config.nodeEnv === 'production') {
      const origin = request.headers.origin;
      if (!origin || origin !== config.clientOrigin) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws/execute') {
      executeWss.handleUpgrade(request, socket, head, (ws) => {
        executeWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/debug') {
      debugWss.handleUpgrade(request, socket, head, (ws) => {
        debugWss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/lsp') {
      lspWss.handleUpgrade(request, socket, head, (ws) => {
        lspWss.emit('connection', ws, request);
      });
    } else {
      socket.write('HTTP/1.1 404 Not Found\r\n\r\n');
      socket.destroy();
    }
  });
}
