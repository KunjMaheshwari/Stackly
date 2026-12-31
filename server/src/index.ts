import http from 'http';
import { createApp } from './app.js';
import { config } from './config.js';
import { attachAllWebSockets } from './ws/WebSocketRouter.js';
import { detectRuntimeCapabilities } from './execution/ExecutionJobManager.js';
import { detectLspCapabilities } from './lsp/JavaLanguageServerBridge.js';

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
