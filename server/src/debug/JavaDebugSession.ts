import { spawn, execFileSync, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  DebugBreakpoint,
  DebugServerMessage,
  DebugStackFrame,
  DebugVariable,
  validateProjectFiles,
} from '@devspace/shared';
import { config } from '../config.js';
import {
  detectMainClass,
  detectRuntimeCapabilities,
} from '../execution/ExecutionJobManager.js';

export interface DebugSessionCallbacks {
  onMessage: (msg: DebugServerMessage) => void;
}

function resolveClassNameForFile(
  filePath: string,
  files: Array<{ path: string; content: string }>
): string {
  const file = files.find((f) => f.path === filePath);
  const baseName = path.basename(filePath, '.java');
  if (!file) return baseName;
  const pkgMatch = /^\s*package\s+([\w.]+)\s*;/m.exec(file.content);
  return pkgMatch ? `${pkgMatch[1]}.${baseName}` : baseName;
}

function resolveFileForClassName(
  className: string,
  files: Array<{ path: string; content: string }>
): string {
  const cleanClass = className.split('$')[0]; // strip inner class suffix
  const expectedSuffix = `${cleanClass.replace(/\./g, '/')}.java`;
  const exact = files.find((f) => f.path.endsWith(expectedSuffix));
  if (exact) return exact.path;
  const simpleName = `${cleanClass.split('.').pop()}.java`;
  return files.find((f) => f.path.endsWith(simpleName))?.path ?? `src/${simpleName}`;
}

export function parseJdbWhereOutput(
  output: string,
  files: Array<{ path: string; content: string }>
): DebugStackFrame[] {
  const frames: DebugStackFrame[] = [];
  // Matches: [1] Main.compute (Main.java:14)
  // Or:      [2] com.app.Solver.solve (Solver.java:22)
  const regex = /^\s*\[(\d+)\]\s+([\w.$]+)\.([\w$<>]+)\s+\(([^:)]+):(\d+)\)/gm;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(output)) !== null) {
    const className = m[2];
    const methodName = m[3];
    const line = Number(m[5]);
    frames.push({
      index: Number(m[1]),
      className,
      methodName,
      file: resolveFileForClassName(className, files),
      line,
    });
  }
  return frames;
}

export function parseJdbLocalsOutput(output: string): DebugVariable[] {
  const variables: DebugVariable[] = [];
  let scope: 'argument' | 'local' = 'local';
  const lines = output.split(/\r?\n/);

  for (const raw of lines) {
    const line = raw.trim();
    if (/^Method arguments:/i.test(line)) {
      scope = 'argument';
      continue;
    }
    if (/^Local variables:/i.test(line)) {
      scope = 'local';
      continue;
    }
    // Strip leading jdb prompt like `main[1] `
    const cleaned = line.replace(/^[\w-]+\[\d+\]\s*/, '');
    const eqIdx = cleaned.indexOf(' = ');
    if (eqIdx > 0) {
      const name = cleaned.slice(0, eqIdx).trim();
      const value = cleaned.slice(eqIdx + 3).trim();
      if (/^[a-zA-Z_$][\w$]*$/.test(name)) {
        variables.push({ name, value, scope });
      }
    }
  }
  return variables;
}

const MAX_CONCURRENT_DEBUG_SESSIONS = 4;
const activeDebugSessions = new Set<JavaDebugSession>();

export function getActiveDebugSessionCount(): number {
  return activeDebugSessions.size;
}

export function killAllDebugSessions(): number {
  let count = 0;
  for (const session of activeDebugSessions) {
    session.stop();
    count++;
  }
  return count;
}

export class JavaDebugSession {
  readonly id = uuidv4();
  private workspaceDir: string | null = null;
  private jvmProcess: ChildProcess | null = null;
  private jdbProcess: ChildProcess | null = null;
  private files: Array<{ path: string; content: string }> = [];
  private closed = false;
  private terminatedEmitted = false;
  private sessionTimer: NodeJS.Timeout | null = null;
  private pendingQuery: {
    buffer: string;
    timer: NodeJS.Timeout;
    resolve: (out: string) => void;
  } | null = null;
  private stopEventBuffer = '';
  private lastStopReason: 'breakpoint' | 'step' | 'pause' | 'entry' = 'breakpoint';

  constructor(private callbacks: DebugSessionCallbacks) {}

  async launch(options: {
    mainClass?: string;
    files: Array<{ path: string; content: string }>;
    breakpoints: DebugBreakpoint[];
  }): Promise<void> {
    if (activeDebugSessions.size >= MAX_CONCURRENT_DEBUG_SESSIONS) {
      this.emit({
        type: 'error',
        message: `Maximum concurrent debug sessions (${MAX_CONCURRENT_DEBUG_SESSIONS}) reached. Close an existing debug session and retry.`,
      });
      return;
    }
    activeDebugSessions.add(this);
    const validation = validateProjectFiles(options.files, {
      maxFiles: config.maxProjectFiles,
      maxFileSizeBytes: config.maxFileSizeBytes,
    });
    if (!validation.valid) {
      this.emit({ type: 'error', message: `Security validation failed: ${validation.errors.join('; ')}` });
      return;
    }

    const caps = detectRuntimeCapabilities();
    if (config.nodeEnv === 'production' && (!caps.dockerAvailable || !caps.dockerImageAvailable)) {
      this.emit({
        type: 'error',
        message: 'Docker sandbox is required for debugging in production (host debugging is disabled).',
      });
      return;
    }

    this.files = options.files;
    const javaFiles = options.files.filter((f) => f.path.endsWith('.java')).map((f) => f.path);
    if (javaFiles.length === 0) {
      this.emit({ type: 'error', message: 'No .java files found to debug.' });
      return;
    }

    const mainClass = options.mainClass?.trim() || detectMainClass(options.files);
    if (!/^[a-zA-Z0-9_.$]+$/.test(mainClass)) {
      this.emit({ type: 'error', message: `Invalid main class: ${mainClass}` });
      return;
    }

    this.workspaceDir = fs.mkdtempSync(path.join(os.tmpdir(), `devspace-dbg-${this.id.slice(0, 8)}-`));
    for (const file of options.files) {
      const dest = path.resolve(this.workspaceDir, file.path);
      if (!dest.startsWith(this.workspaceDir + path.sep)) {
        this.cleanup();
        this.emit({ type: 'error', message: `Path traversal blocked: ${file.path}` });
        return;
      }
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, file.content, 'utf-8');
    }

    // 1. Compile with full debug symbols (`javac -g`)
    const outDir = path.join(this.workspaceDir, 'out');
    fs.mkdirSync(outDir, { recursive: true });
    try {
      execFileSync('javac', ['-g', '-d', 'out', ...javaFiles], {
        cwd: this.workspaceDir,
        encoding: 'utf-8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20000,
      });
    } catch (err: unknown) {
      const e = err as { stderr?: string; stdout?: string; message?: string };
      const msg = (e.stderr || e.stdout || e.message || 'Compilation failed').trim();
      this.cleanup();
      this.emit({ type: 'error', message: `Compilation failed:\n${msg}` });
      return;
    }

    // 2. Launch target JVM with JDWP bound strictly to loopback (127.0.0.1:0)
    const jdwpArg = '-agentlib:jdwp=transport=dt_socket,server=y,suspend=y,address=127.0.0.1:0';
    const memFlag = `-Xmx${Math.min(config.maxMemoryMb, 256)}m`;

    const jvm = spawn('java', [memFlag, jdwpArg, '-cp', 'out', mainClass], {
      cwd: this.workspaceDir,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.jvmProcess = jvm;

    // Auto-terminate after 5 minutes to prevent leaked debug JVMs
    this.sessionTimer = setTimeout(() => {
      this.emit({ type: 'stderr', data: '\n[DevSpace Debugger] Session timed out after 5 minutes.\n' });
      this.stop();
    }, 5 * 60 * 1000);

    let jdwpPort: number | null = null;
    let bootBuffer = '';

    const portPromise = new Promise<number>((resolve, reject) => {
      const bootTimer = setTimeout(() => reject(new Error('Timed out waiting for JDWP socket')), 10000);

      const onBootData = (chunk: Buffer) => {
        const text = chunk.toString('utf-8');
        bootBuffer += text;
        const match = /Listening for transport dt_socket at address:\s*(\d+)/.exec(bootBuffer);
        if (match && !jdwpPort) {
          jdwpPort = Number(match[1]);
          clearTimeout(bootTimer);
          resolve(jdwpPort);
        }
      };

      jvm.stdout?.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf-8');
        if (!jdwpPort) {
          onBootData(chunk);
          // Filter out the JDWP bootstrap line from user stdout
          const cleaned = text.replace(/Listening for transport dt_socket at address:\s*\d+\r?\n?/, '');
          if (cleaned) this.emit({ type: 'stdout', data: cleaned });
        } else {
          this.emit({ type: 'stdout', data: text });
        }
      });

      jvm.stderr?.on('data', (chunk: Buffer) => {
        const text = chunk.toString('utf-8');
        if (!jdwpPort) onBootData(chunk);
        this.emit({ type: 'stderr', data: text });
      });

      jvm.on('error', (err) => {
        clearTimeout(bootTimer);
        reject(err);
      });

      jvm.on('close', (code) => {
        clearTimeout(bootTimer);
        if (!jdwpPort) {
          reject(new Error(`Target JVM exited before JDWP attached (code ${code})`));
        } else {
          this.cleanup();
          this.emit({ type: 'terminated', exitCode: code });
        }
      });
    });

    let port: number;
    try {
      port = await portPromise;
    } catch (err) {
      this.cleanup();
      this.emit({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to start JDWP debug target',
      });
      return;
    }

    // 3. Attach internal OpenJDK jdb over loopback
    const jdb = spawn('jdb', ['-attach', `127.0.0.1:${port}`], {
      cwd: this.workspaceDir,
      detached: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.jdbProcess = jdb;

    jdb.stdout?.on('data', (chunk: Buffer) => {
      this.handleJdbOutput(chunk.toString('utf-8'));
    });
    jdb.stderr?.on('data', (chunk: Buffer) => {
      this.handleJdbOutput(chunk.toString('utf-8'));
    });
    jdb.on('close', () => {
      if (!this.closed) {
        this.cleanup();
        this.emit({ type: 'terminated', exitCode: 0 });
      }
    });

    this.emit({ type: 'launched', sessionId: this.id, mainClass });

    // Wait briefly for jdb attach prompt, then register breakpoints and start
    await new Promise((r) => setTimeout(r, 350));

    for (const bp of options.breakpoints) {
      const fqn = bp.className || resolveClassNameForFile(bp.file, this.files);
      this.sendJdbRaw(`stop at ${fqn}:${bp.line}\n`);
    }

    // Resume from initial JDWP suspend=y so program runs to first breakpoint (or exits)
    this.lastStopReason = 'breakpoint';
    this.sendJdbRaw('cont\n');
  }

  continue(): void {
    this.lastStopReason = 'breakpoint';
    this.emit({ type: 'resumed' });
    this.sendJdbRaw('cont\n');
  }

  pause(): void {
    this.lastStopReason = 'pause';
    this.sendJdbRaw('suspend\n');
    void this.inspectPausedState('pause');
  }

  stepOver(): void {
    this.lastStopReason = 'step';
    this.emit({ type: 'resumed' });
    this.sendJdbRaw('next\n');
  }

  stepInto(): void {
    this.lastStopReason = 'step';
    this.emit({ type: 'resumed' });
    this.sendJdbRaw('step\n');
  }

  stepOut(): void {
    this.lastStopReason = 'step';
    this.emit({ type: 'resumed' });
    this.sendJdbRaw('step up\n');
  }

  setBreakpoint(bp: DebugBreakpoint): void {
    const fqn = bp.className || resolveClassNameForFile(bp.file, this.files);
    this.sendJdbRaw(`stop at ${fqn}:${bp.line}\n`);
  }

  removeBreakpoint(bp: DebugBreakpoint): void {
    const fqn = bp.className || resolveClassNameForFile(bp.file, this.files);
    this.sendJdbRaw(`clear ${fqn}:${bp.line}\n`);
  }

  async evaluate(expression: string): Promise<void> {
    const trimmed = expression.trim();
    if (!trimmed || /[\r\n]/.test(trimmed)) {
      this.emit({
        type: 'evaluated',
        result: { expression, value: '', error: 'Invalid expression' },
      });
      return;
    }
    const out = await this.queryJdb(`eval ${trimmed}`);
    const cleanedLines = out
      .split(/\r?\n/)
      .map((l) => l.replace(/^[\w-]+\[\d+\]\s*/, '').trim())
      .filter((l) => l.length > 0 && l !== '>');

    const joined = cleanedLines.join(' ');
    const eqIdx = joined.indexOf(' = ');
    if (eqIdx !== -1) {
      this.emit({
        type: 'evaluated',
        result: { expression: trimmed, value: joined.slice(eqIdx + 3).trim() },
      });
    } else {
      this.emit({
        type: 'evaluated',
        result: { expression: trimmed, value: joined || 'unavailable' },
      });
    }
  }

  writeStdin(data: string): void {
    if (this.jvmProcess?.stdin && !this.jvmProcess.stdin.destroyed) {
      this.jvmProcess.stdin.write(data);
    }
  }

  stop(): void {
    if (this.closed) return;
    this.sendJdbRaw('quit\n');
    this.cleanup();
    this.emit({ type: 'terminated', exitCode: 0 });
  }

  private sendJdbRaw(cmd: string): void {
    if (this.jdbProcess?.stdin && !this.jdbProcess.stdin.destroyed) {
      this.jdbProcess.stdin.write(cmd);
    }
  }

  private queryJdb(cmd: string): Promise<string> {
    return new Promise((resolve) => {
      if (this.pendingQuery) {
        clearTimeout(this.pendingQuery.timer);
        this.pendingQuery.resolve(this.pendingQuery.buffer);
      }
      const timer = setTimeout(() => {
        if (this.pendingQuery) {
          const buf = this.pendingQuery.buffer;
          this.pendingQuery = null;
          resolve(buf);
        }
      }, 450);

      this.pendingQuery = { buffer: '', timer, resolve };
      this.sendJdbRaw(`${cmd}\n`);
    });
  }

  private handleJdbOutput(text: string): void {
    if (this.pendingQuery) {
      this.pendingQuery.buffer += text;
      // Resolve early once jdb thread prompt returns (e.g. `main[1] `)
      if (/[\w-]+\[\d+\]\s*$/.test(this.pendingQuery.buffer)) {
        const pending = this.pendingQuery;
        clearTimeout(pending.timer);
        this.pendingQuery = null;
        pending.resolve(pending.buffer);
      }
      return;
    }

    this.stopEventBuffer += text;

    // Detect jdb stop events:
    // Breakpoint hit: "thread=main", Main.main(), line=6 bci=4
    // Step completed: "thread=main", Main.main(), line=7 bci=10
    const stopRegex =
      /(Breakpoint hit|Step completed|Exception occurred:[^\n"]+?):\s*"thread=[^"]+",\s+([\w.$]+)\.([\w$<>]+)\(\),\s+line=(\d+)/;
    const altExceptionRegex =
      /Exception occurred:\s+([\w.$]+)[^\n]*"thread=[^"]+",\s+([\w.$]+)\.([\w$<>]+)\(\),\s+line=(\d+)/;
    const match = stopRegex.exec(this.stopEventBuffer) || altExceptionRegex.exec(this.stopEventBuffer);
    // Wait until jdb finishes printing the source line and prompt (e.g. `main[1] `)
    if (match && /[\w-]+\[\d+\]\s*$/.test(this.stopEventBuffer)) {
      const reason =
        match[1] === 'Breakpoint hit'
          ? 'breakpoint'
          : match[1] === 'Step completed'
            ? 'step'
            : 'pause';
      const className = match[2];
      const methodName = match[3];
      const line = Number(match[4]);
      this.stopEventBuffer = '';
      void this.inspectPausedState(reason, { className, methodName, line });
    }
  }

  private async inspectPausedState(
    reason: 'breakpoint' | 'step' | 'pause' | 'entry',
    hint?: { className: string; methodName: string; line: number }
  ): Promise<void> {
    if (this.closed) return;
    const whereOut = await this.queryJdb('where');
    const localsOut = await this.queryJdb('locals');

    const frames = parseJdbWhereOutput(whereOut, this.files);
    const variables = parseJdbLocalsOutput(localsOut);

    const top = frames[0];
    const className = hint?.className ?? top?.className ?? 'Main';
    const methodName = hint?.methodName ?? top?.methodName ?? 'main';
    const line = hint?.line ?? top?.line ?? 1;
    const file = top?.file ?? resolveFileForClassName(className, this.files);

    this.emit({
      type: 'paused',
      reason: reason || this.lastStopReason,
      file,
      line,
      className,
      methodName,
      frames,
      variables,
    });
  }

  private emit(msg: DebugServerMessage): void {
    if (msg.type === 'terminated') {
      if (this.terminatedEmitted) return;
      this.terminatedEmitted = true;
      this.callbacks.onMessage(msg);
      return;
    }
    if (!this.closed || msg.type === 'error') {
      this.callbacks.onMessage(msg);
    }
  }

  private cleanup(): void {
    activeDebugSessions.delete(this);
    if (this.closed) return;
    this.closed = true;
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
    if (this.pendingQuery) {
      clearTimeout(this.pendingQuery.timer);
      this.pendingQuery = null;
    }
    for (const proc of [this.jdbProcess, this.jvmProcess]) {
      if (proc?.pid) {
        try {
          process.kill(-proc.pid, 'SIGKILL');
        } catch {
          try {
            proc.kill('SIGKILL');
          } catch {
            // already exited
          }
        }
      }
    }
    this.jdbProcess = null;
    this.jvmProcess = null;

    if (this.workspaceDir) {
      try {
        fs.rmSync(this.workspaceDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
      this.workspaceDir = null;
    }
  }
}
