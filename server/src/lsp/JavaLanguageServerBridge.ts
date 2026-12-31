import { execFileSync, spawn, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { CompilerDiagnostic, validateProjectFiles } from '@devspace/shared';
import { parseCompilerDiagnostics } from '../execution/BuildOutputParser.js';
import { config } from '../config.js';

export interface LspCapabilities {
  mode: 'jdtls' | 'javac-jvm';
  jdtlsAvailable: boolean;
  jdtlsPath: string | null;
  jdbAvailable: boolean;
}

export function detectLspCapabilities(): LspCapabilities {
  let jdtlsPath: string | null = process.env.JDTLS_BIN || null;
  if (!jdtlsPath) {
    try {
      jdtlsPath = execFileSync('which', ['jdtls'], {
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 3000,
      }).trim();
    } catch {
      jdtlsPath = null;
    }
  }

  let jdbAvailable = false;
  try {
    execFileSync('jdb', ['-version'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 3000,
    });
    jdbAvailable = true;
  } catch {
    jdbAvailable = false;
  }

  const jdtlsAvailable = Boolean(jdtlsPath && fs.existsSync(jdtlsPath));
  return {
    mode: jdtlsAvailable ? 'jdtls' : 'javac-jvm',
    jdtlsAvailable,
    jdtlsPath: jdtlsAvailable ? jdtlsPath : null,
    jdbAvailable,
  };
}

/**
 * Runs real OpenJDK 21 `javac -Xlint:all` in an ephemeral workspace to produce
 * live JVM-verified compiler diagnostics without executing user code.
 */
export function analyzeJavaProjectWithJavac(
  files: Array<{ path: string; content: string }>
): { diagnostics: CompilerDiagnostic[]; sourceRoots: string[]; testRoots: string[]; resourceRoots: string[] } {
  const validation = validateProjectFiles(files, {
    maxFiles: config.maxProjectFiles,
    maxFileSizeBytes: config.maxFileSizeBytes,
  });
  if (!validation.valid) {
    throw new Error(validation.errors.join('; '));
  }

  const sourceRoots = Array.from(
    new Set(
      files
        .filter((f) => f.path.endsWith('.java') && !f.path.startsWith('src/test/'))
        .map((f) => (f.path.startsWith('src/main/java/') ? 'src/main/java' : 'src'))
    )
  );
  const testRoots = files.some((f) => f.path.startsWith('src/test/java/'))
    ? ['src/test/java']
    : [];
  const resourceRoots = files.some((f) => f.path.startsWith('src/test/resources/'))
    ? ['src/test/resources']
    : [];

  const javaFiles = files
    .filter((f) => f.path.endsWith('.java') && !f.path.startsWith('src/test/'))
    .map((f) => f.path);

  if (javaFiles.length === 0) {
    return { diagnostics: [], sourceRoots, testRoots, resourceRoots };
  }

  // For Maven/Gradle projects with external dependencies, only run bare javac on standalone DSA projects
  const hasBuildTool = files.some(
    (f) => f.path === 'pom.xml' || f.path === 'build.gradle' || f.path === 'build.gradle.kts'
  );
  if (hasBuildTool) {
    return { diagnostics: [], sourceRoots, testRoots, resourceRoots };
  }

  const wsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devspace-lsp-'));
  try {
    for (const file of files) {
      const dest = path.resolve(wsDir, file.path);
      if (!dest.startsWith(wsDir + path.sep)) continue;
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, file.content, 'utf-8');
    }

    const outDir = path.join(wsDir, 'out');
    fs.mkdirSync(outDir, { recursive: true });

    try {
      execFileSync('javac', ['-Xlint:all', '-d', 'out', ...javaFiles], {
        cwd: wsDir,
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 15000,
      });
      return { diagnostics: [], sourceRoots, testRoots, resourceRoots };
    } catch (err: unknown) {
      const e = err as { stderr?: string; stdout?: string };
      const output = `${e.stdout || ''}\n${e.stderr || ''}`;
      return {
        diagnostics: parseCompilerDiagnostics(output, wsDir),
        sourceRoots,
        testRoots,
        resourceRoots,
      };
    }
  } finally {
    try {
      fs.rmSync(wsDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

/**
 * WebSocket LSP bridge (/ws/lsp).
 * When Eclipse JDT.LS (`jdtls`) is installed, spawns a real `jdtls` JVM process and
 * proxies JSON-RPC 2.0 frames over stdio. Otherwise, serves real JVM `javac` diagnostics
 * and reports active mode honestly.
 */
export function createLspWebSocketServer(): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 6 * 1024 * 1024,
  });

  wss.on('connection', (ws: WebSocket) => {
    const caps = detectLspCapabilities();
    let jdtlsProc: ChildProcess | null = null;
    let jdtlsDataDir: string | null = null;

    ws.send(
      JSON.stringify({
        type: 'lsp-status',
        mode: caps.mode,
        jdtlsAvailable: caps.jdtlsAvailable,
      })
    );

    if (caps.jdtlsAvailable && caps.jdtlsPath) {
      jdtlsDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'devspace-jdtls-'));
      jdtlsProc = spawn(caps.jdtlsPath, ['-data', jdtlsDataDir], {
        detached: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let rpcBuffer = '';
      jdtlsProc.stdout?.on('data', (chunk: Buffer) => {
        rpcBuffer += chunk.toString('utf-8');
        while (true) {
          const headerEnd = rpcBuffer.indexOf('\r\n\r\n');
          if (headerEnd === -1) break;
          const header = rpcBuffer.slice(0, headerEnd);
          const lenMatch = /Content-Length:\s*(\d+)/i.exec(header);
          if (!lenMatch) break;
          const contentLength = Number(lenMatch[1]);
          const totalLen = headerEnd + 4 + contentLength;
          if (rpcBuffer.length < totalLen) break;
          const jsonStr = rpcBuffer.slice(headerEnd + 4, totalLen);
          rpcBuffer = rpcBuffer.slice(totalLen);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(jsonStr);
          }
        }
      });
    }

    ws.on('message', (raw) => {
      const text = raw.toString('utf-8');
      if (jdtlsProc?.stdin && !jdtlsProc.stdin.destroyed) {
        const byteLen = Buffer.byteLength(text, 'utf-8');
        jdtlsProc.stdin.write(`Content-Length: ${byteLen}\r\n\r\n${text}`);
        return;
      }

      try {
        const msg = JSON.parse(text) as {
          type?: string;
          files?: Array<{ path: string; content: string }>;
        };
        if (msg.type === 'analyze' && Array.isArray(msg.files)) {
          const result = analyzeJavaProjectWithJavac(msg.files);
          ws.send(JSON.stringify({ type: 'diagnostics', ...result }));
        }
      } catch (err) {
        ws.send(
          JSON.stringify({
            type: 'error',
            message: err instanceof Error ? err.message : 'LSP analysis error',
          })
        );
      }
    });

    ws.on('close', () => {
      if (jdtlsProc) {
        if (jdtlsProc.pid) {
          try {
            process.kill(-jdtlsProc.pid, 'SIGKILL');
          } catch {
            jdtlsProc.kill('SIGKILL');
          }
        }
        jdtlsProc = null;
      }
      if (jdtlsDataDir) {
        try {
          fs.rmSync(jdtlsDataDir, { recursive: true, force: true });
        } catch {
          // ignore
        }
      }
    });
  });

  return wss;
}
