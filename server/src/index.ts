import http from 'http';
import { createApp } from './app.js';
import { config } from './config.js';
import { attachAllWebSockets } from './ws/WebSocketRouter.js';
import {
  detectRuntimeCapabilities,
  jobManager,
} from './execution/ExecutionJobManager.js';
import { detectLspCapabilities } from './lsp/JavaLanguageServerBridge.js';
import { killAllDebugSessions } from './debug/JavaDebugSession.js';

const app = createApp();
const server = http.createServer(app);

attachAllWebSockets(server);

server.listen(config.port, () => {
  const caps = detectRuntimeCapabilities();
  const lsp = detectLspCapabilities();
  console.log(`[DevSpace IDE Server] Listening on http://localhost:${config.port}`);
  console.log(
    `[DevSpace Runtime] mode=${caps.activeMode} | java=${caps.javaVersion ?? 'missing'} | mvn=${caps.mavenVersion ? 'available' : 'missing'} | gradle=${caps.gradleVersion ?? 'missing'} | jdb=${lsp.jdbAvailable ? 'available' : 'missing'} | lsp=${lsp.mode}`
  );
});

let shuttingDown = false;
function gracefulShutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[DevSpace IDE Server] Received ${signal}. Cleaning up active jobs and debug sessions...`);

  const killedJobs = jobManager.killAllJobs();
  const killedDebug = killAllDebugSessions();
  console.log(
    `[DevSpace IDE Server] Terminated ${killedJobs} execution job(s) and ${killedDebug} debug session(s).`
  );

  server.close(() => {
    console.log('[DevSpace IDE Server] HTTP server closed cleanly.');
    process.exit(0);
  });

  // Force exit if connections hang past 3s
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
