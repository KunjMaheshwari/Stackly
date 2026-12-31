import { spawn, execFileSync, ChildProcess } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import {
  BuildTool,
  CompilerDiagnostic,
  ExecutionAction,
  ExecutionMetrics,
  TestResultItem,
  validateProjectFiles,
} from '@devspace/shared';
import { config } from '../config.js';
import {
  parseCompilerDiagnostics,
  parseTestReportsFromWorkspace,
} from './BuildOutputParser.js';

export interface StartJobOptions {
  action: ExecutionAction;
  buildTool: BuildTool;
  mainClass?: string;
  testFilter?: string;
  files: Array<{ path: string; content: string }>;
  timeoutMs?: number;
  onStarted?: (info: { jobId: string; runtimeMode: 'docker' | 'local'; command: string }) => void;
  onStdout?: (chunk: string) => void;
  onStderr?: (chunk: string) => void;
  onDiagnostics?: (diagnostics: CompilerDiagnostic[]) => void;
  onTestResults?: (results: TestResultItem[]) => void;
  onExit?: (metrics: ExecutionMetrics) => void;
  onError?: (message: string) => void;
}

export interface ActiveJob {
  id: string;
  runtimeMode: 'docker' | 'local';
  workspaceDir: string;
  containerName?: string;
  child?: ChildProcess;
  timer?: NodeJS.Timeout;
  killed: boolean;
  timedOut: boolean;
  writeStdin: (data: string) => void;
  kill: () => void;
}

export interface RuntimeCapabilities {
  activeMode: 'docker' | 'local';
  dockerAvailable: boolean;
  dockerImageAvailable: boolean;
  dockerBrowserImageAvailable: boolean;
  javaVersion: string | null;
  mavenVersion: string | null;
  gradleVersion: string | null;
}

function probeCommand(cmd: string, args: string[]): string | null {
  try {
    const out = execFileSync(cmd, args, {
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 5000,
    });
    const lines = out
      .trim()
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^-+$/.test(l));
    return lines[0] || 'available';
  } catch (err: unknown) {
    // `java -version` prints to stderr in some builds
    const e = err as { stderr?: string; stdout?: string; status?: number };
    if (e.status === 0 && (e.stderr || e.stdout)) {
      return (e.stdout || e.stderr || '').trim().split('\n')[0] || 'available';
    }
    return null;
  }
}

let cachedCaps: { value: RuntimeCapabilities; expiresAt: number; key: string } | null = null;

export function detectRuntimeCapabilities(forceRefresh = false): RuntimeCapabilities {
  const cacheKey = `${config.nodeEnv}:${config.executionMode}:${config.dockerRunnerImage}:${process.env.PATH || ''}`;
  if (!forceRefresh && cachedCaps && cachedCaps.key === cacheKey && Date.now() < cachedCaps.expiresAt) {
    return cachedCaps.value;
  }

  let dockerAvailable = false;
  let dockerImageAvailable = false;
  let dockerBrowserImageAvailable = false;

  if (config.executionMode !== 'local') {
    const dockerVer = probeCommand('docker', ['info', '--format', '{{.ServerVersion}}']);
    if (dockerVer) {
      dockerAvailable = true;
      const img = probeCommand('docker', ['image', 'inspect', config.dockerRunnerImage, '--format', '{{.Id}}']);
      dockerImageAvailable = Boolean(img);
      const browserImg = probeCommand('docker', [
        'image',
        'inspect',
        config.dockerBrowserRunnerImage,
        '--format',
        '{{.Id}}',
      ]);
      dockerBrowserImageAvailable = Boolean(browserImg);
    }
  }

  const isProd = config.nodeEnv === 'production';
  const activeMode: 'docker' | 'local' =
    isProd || config.executionMode === 'docker'
      ? 'docker'
      : config.executionMode === 'auto' && dockerAvailable && dockerImageAvailable
        ? 'docker'
        : 'local';

  // Probe Java version (java -version writes to stderr, so use javac -version)
  const javaVersion = probeCommand('javac', ['-version']);
  const mavenVersion = probeCommand('mvn', ['-v']);
  const gradleVersion = probeCommand('gradle', ['-v']);

  const value: RuntimeCapabilities = {
    activeMode,
    dockerAvailable,
    dockerImageAvailable,
    dockerBrowserImageAvailable,
    javaVersion,
    mavenVersion,
    gradleVersion,
  };
  cachedCaps = { value, expiresAt: Date.now() + 10_000, key: cacheKey };
  return value;
}

export function detectMainClass(files: Array<{ path: string; content: string }>): string {
  const javaFiles = files.filter((f) => f.path.endsWith('.java'));
  // Prefer a file containing `public static void main`
  const mainRegex = /public\s+static\s+void\s+main\s*\(/;
  const target =
    javaFiles.find((f) => mainRegex.test(f.content)) ||
    javaFiles.find((f) => path.basename(f.path) === 'Main.java') ||
    javaFiles[0];

  if (!target) return 'Main';

  const pkgMatch = /^\s*package\s+([\w.]+)\s*;/m.exec(target.content);
  const className = path.basename(target.path, '.java');
  return pkgMatch ? `${pkgMatch[1]}.${className}` : className;
}

export class ExecutionJobManager {
  private activeJobs = new Map<string, ActiveJob>();

  getActiveJobCount(): number {
    return this.activeJobs.size;
  }

  getJob(jobId: string): ActiveJob | undefined {
    return this.activeJobs.get(jobId);
  }

  killJob(jobId: string): boolean {
    const job = this.activeJobs.get(jobId);
    if (!job) return false;
    job.kill();
    return true;
  }

  killAllJobs(): number {
    let count = 0;
    for (const job of this.activeJobs.values()) {
      job.kill();
      count++;
    }
    return count;
  }

  startJob(options: StartJobOptions): ActiveJob | null {
    if (this.activeJobs.size >= config.maxConcurrentJobs) {
      options.onError?.('Execution queue is full. Please wait for an active job to complete.');
      return null;
    }

    const validation = validateProjectFiles(options.files, {
      maxFiles: config.maxProjectFiles,
      maxFileSizeBytes: config.maxFileSizeBytes,
    });

    if (!validation.valid) {
      options.onError?.(`Security validation failed:\n${validation.errors.join('\n')}`);
      return null;
    }

    const capabilities = detectRuntimeCapabilities();
    const requireDocker = config.nodeEnv === 'production' || config.executionMode === 'docker';
    if (requireDocker && (!capabilities.dockerAvailable || !capabilities.dockerImageAvailable)) {
      options.onError?.(
        `Docker sandbox execution is required${config.nodeEnv === 'production' ? ' in production (host fallback is disabled)' : ''}, but Docker daemon or image "${config.dockerRunnerImage}" is unavailable. Run "npm run docker:build-runner" and ensure Docker is running.`
      );
      return null;
    }

    const jobId = uuidv4();
    const workspaceDir = fs.mkdtempSync(path.join(os.tmpdir(), `devspace-job-${jobId.slice(0, 8)}-`));

    try {
      for (const file of options.files) {
        const dest = path.resolve(workspaceDir, file.path);
        // Double-check containment inside workspaceDir
        if (!dest.startsWith(workspaceDir + path.sep)) {
          throw new Error(`Path traversal blocked for ${file.path}`);
        }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, file.content, 'utf-8');
      }
    } catch (err: unknown) {
      this.cleanupDir(workspaceDir);
      options.onError?.(err instanceof Error ? err.message : 'Failed to prepare execution workspace.');
      return null;
    }

    const javaFiles = options.files
      .filter((f) => f.path.endsWith('.java'))
      .map((f) => f.path);

    const shellCommand = this.buildCommand(options, javaFiles, capabilities);
    if (!shellCommand) {
      this.cleanupDir(workspaceDir);
      return null;
    }

    const isBuildAction = options.action.startsWith('mvn-') || options.action.startsWith('gradle-');
    const timeoutMs = options.timeoutMs ?? (isBuildAction ? config.buildTimeoutMs : config.executionTimeoutMs);
    const runtimeMode = capabilities.activeMode;
    const containerName = runtimeMode === 'docker' ? `devspace-job-${jobId.slice(0, 12)}` : undefined;

    const job: ActiveJob = {
      id: jobId,
      runtimeMode,
      workspaceDir,
      containerName,
      killed: false,
      timedOut: false,
      writeStdin: (data: string) => {
        if (job.child && job.child.stdin && !job.child.stdin.destroyed) {
          job.child.stdin.write(data);
        }
      },
      kill: () => {
        if (job.killed) return;
        job.killed = true;
        this.terminateJobProcess(job);
      },
    };

    this.activeJobs.set(jobId, job);

    const startTime = Date.now();
    let combinedOutput = '';

    let spawnCmd: string;
    let spawnArgs: string[];

    if (runtimeMode === 'docker') {
      const isBrowserProject =
        isBuildAction &&
        options.files.some(
          (f) =>
            (f.path === 'pom.xml' || f.path === 'build.gradle' || f.path === 'build.gradle.kts') &&
            (f.content.includes('com.microsoft.playwright') || f.content.includes('selenium-java'))
        );
      const useBrowserImage = isBrowserProject && capabilities.dockerBrowserImageAvailable;
      const selectedImage = useBrowserImage
        ? config.dockerBrowserRunnerImage
        : config.dockerRunnerImage;

      const allowNetwork = isBuildAction; // Maven/Gradle & API/UI tests may need network; DSA runs with --network=none
      const memoryMb = useBrowserImage
        ? 2048
        : isBuildAction
          ? Math.max(config.maxMemoryMb, 1024)
          : config.maxMemoryMb;
      const pidsLimit = useBrowserImage
        ? 256
        : isBuildAction
          ? Math.max(config.maxPids, 192)
          : config.maxPids;
      const tmpfsOpt = isBuildAction
        ? '/tmp:rw,exec,nosuid,size=256m'
        : '/tmp:rw,noexec,nosuid,size=128m';
      spawnCmd = 'docker';
      spawnArgs = [
        'run',
        '--rm',
        '-i',
        '--name',
        containerName!,
        '--user',
        '1001:1001',
        `--cpus=${useBrowserImage ? 2 : config.maxCpus}`,
        `--memory=${memoryMb}m`,
        `--pids-limit=${pidsLimit}`,
        ...(useBrowserImage ? ['--shm-size=512m'] : []),
        '--cap-drop=ALL',
        '--security-opt=no-new-privileges',
        ...(!isBuildAction ? ['--read-only'] : []),
        '--tmpfs',
        tmpfsOpt,
        `--network=${allowNetwork ? 'bridge' : 'none'}`,
        '-v',
        `${workspaceDir}:/workspace`,
        '-w',
        '/workspace',
        selectedImage,
        'sh',
        '-c',
        shellCommand,
      ];
    } else {
      spawnCmd = 'sh';
      spawnArgs = ['-c', shellCommand];
    }

    const child = spawn(spawnCmd, spawnArgs, {
      cwd: workspaceDir,
      detached: runtimeMode === 'local',
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        PATH: process.env.PATH || '/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin',
        HOME: process.env.HOME || os.homedir(),
        JAVA_HOME: process.env.JAVA_HOME || '',
        TERM: 'xterm-256color',
      },
    });

    job.child = child;

    options.onStarted?.({
      jobId,
      runtimeMode,
      command: shellCommand,
    });

    job.timer = setTimeout(() => {
      job.timedOut = true;
      options.onStderr?.(`\r\n[DevSpace] Execution timed out after ${Math.round(timeoutMs / 1000)}s.\r\n`);
      this.terminateJobProcess(job);
    }, timeoutMs);

    const MAX_OUTPUT_BYTES = 1024 * 1024; // 1 MB output cap per execution
    let outputBytes = 0;
    let outputLimitHit = false;

    const handleOutputChunk = (chunk: Buffer, stream: 'stdout' | 'stderr') => {
      if (outputLimitHit) return;
      outputBytes += chunk.length;
      if (outputBytes > MAX_OUTPUT_BYTES) {
        outputLimitHit = true;
        job.killed = true;
        options.onStderr?.(
          `\r\n[Stackly] Output limit exceeded (${Math.round(MAX_OUTPUT_BYTES / 1024)} KB). Process terminated.\r\n`
        );
        this.terminateJobProcess(job);
        return;
      }
      const text = chunk.toString('utf-8');
      if (combinedOutput.length < MAX_OUTPUT_BYTES) {
        combinedOutput += text;
      }
      if (stream === 'stdout') {
        options.onStdout?.(text);
      } else {
        options.onStderr?.(text);
      }
    };

    child.stdout?.on('data', (chunk: Buffer) => handleOutputChunk(chunk, 'stdout'));
    child.stderr?.on('data', (chunk: Buffer) => handleOutputChunk(chunk, 'stderr'));

    child.on('error', (err) => {
      if (job.timer) clearTimeout(job.timer);
      this.activeJobs.delete(jobId);
      this.cleanupDir(workspaceDir);
      options.onError?.(`Execution process error: ${err.message}`);
    });

    child.on('close', (code) => {
      if (job.timer) clearTimeout(job.timer);
      this.activeJobs.delete(jobId);

      const durationMs = Date.now() - startTime;
      const diagnostics = parseCompilerDiagnostics(combinedOutput, workspaceDir);
      if (diagnostics.length > 0) {
        options.onDiagnostics?.(diagnostics);
      }

      const testResults = parseTestReportsFromWorkspace(workspaceDir);
      if (testResults.length > 0) {
        options.onTestResults?.(testResults);
      }

      this.cleanupDir(workspaceDir);

      options.onExit?.({
        durationMs,
        exitCode: code,
        timedOut: job.timedOut,
        killed: job.killed,
        runtimeMode,
      });
    });

    return job;
  }

  private buildCommand(
    options: StartJobOptions,
    javaFiles: string[],
    capabilities: RuntimeCapabilities
  ): string | null {
    const { action } = options;

    if (action === 'compile' || action === 'run') {
      if (javaFiles.length === 0) {
        options.onError?.('No .java source files found in the project.');
        return null;
      }
      const quotedFiles = javaFiles.map((f) => `'${f.replace(/'/g, "'\\''")}'`).join(' ');
      if (action === 'compile') {
        return `mkdir -p out && javac -d out ${quotedFiles}`;
      }
      const mainClass = options.mainClass?.trim() || detectMainClass(options.files);
      if (!/^[a-zA-Z0-9_.$]+$/.test(mainClass)) {
        options.onError?.(`Invalid main class name: ${mainClass}`);
        return null;
      }
      const memFlag = `-Xmx${Math.min(config.maxMemoryMb, 512)}m`;
      return `mkdir -p out && javac -d out ${quotedFiles} && java ${memFlag} -cp out ${mainClass}`;
    }

    if (action.startsWith('mvn-')) {
      const hasPom = options.files.some((f) => f.path === 'pom.xml');
      if (!hasPom) {
        options.onError?.('Cannot run Maven command: pom.xml not found in project root.');
        return null;
      }
      if (capabilities.activeMode === 'local' && !capabilities.mavenVersion) {
        options.onError?.('Maven (mvn) is not installed locally and Docker runner is unavailable.');
        return null;
      }
      const safeTestFilter =
        options.testFilter && /^[a-zA-Z0-9_.#$]+$/.test(options.testFilter.trim())
          ? options.testFilter.trim()
          : undefined;
      if (options.testFilter && !safeTestFilter) {
        options.onError?.(`Invalid test filter: ${options.testFilter}`);
        return null;
      }
      switch (action) {
        case 'mvn-clean':
          return 'mvn -B clean';
        case 'mvn-compile':
          return 'mvn -B compile test-compile';
        case 'mvn-test':
          return safeTestFilter
            ? `mvn -B test -Dtest=${safeTestFilter} -DfailIfNoTests=false`
            : 'mvn -B test';
        case 'mvn-clean-test':
          return safeTestFilter
            ? `mvn -B clean test -Dtest=${safeTestFilter} -DfailIfNoTests=false`
            : 'mvn -B clean test';
      }
    }

    if (action.startsWith('gradle-')) {
      const hasGradle = options.files.some(
        (f) => f.path === 'build.gradle' || f.path === 'build.gradle.kts'
      );
      if (!hasGradle) {
        options.onError?.('Cannot run Gradle command: build.gradle or build.gradle.kts not found.');
        return null;
      }
      if (capabilities.activeMode === 'local' && !capabilities.gradleVersion) {
        options.onError?.(
          'Gradle is not installed on this host and the Docker runner is not active. Start Docker and build the runner image (`npm run docker:build-runner`) or install Gradle locally (`brew install gradle`).'
        );
        return null;
      }
      const safeTestFilter =
        options.testFilter && /^[a-zA-Z0-9_.*#$]+$/.test(options.testFilter.trim())
          ? options.testFilter.trim()
          : undefined;
      if (options.testFilter && !safeTestFilter) {
        options.onError?.(`Invalid Gradle test filter: ${options.testFilter}`);
        return null;
      }
      switch (action) {
        case 'gradle-build':
          return 'gradle --no-daemon --no-watch-fs build';
        case 'gradle-test':
          return safeTestFilter
            ? `gradle --no-daemon --no-watch-fs test --tests '${safeTestFilter}'`
            : 'gradle --no-daemon --no-watch-fs test';
      }
    }

    options.onError?.(`Unsupported execution action: ${action}`);
    return null;
  }

  private terminateJobProcess(job: ActiveJob): void {
    if (job.runtimeMode === 'docker' && job.containerName) {
      try {
        execFileSync('docker', ['rm', '-f', job.containerName], {
          stdio: 'ignore',
          timeout: 5000,
        });
      } catch {
        // Container may already be removed by --rm
      }
    }
    if (job.child && job.child.pid) {
      try {
        if (job.runtimeMode === 'local') {
          // Kill the entire detached process group so child `java` / `mvn` processes terminate cleanly
          process.kill(-job.child.pid, 'SIGKILL');
        } else {
          job.child.kill('SIGKILL');
        }
      } catch {
        // Process may already have exited
      }
    }
  }

  private cleanupDir(dirPath: string): void {
    try {
      fs.rmSync(dirPath, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  }
}

export const jobManager = new ExecutionJobManager();
