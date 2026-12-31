import dotenv from 'dotenv';

dotenv.config();

export interface ServerConfig {
  port: number;
  nodeEnv: string;
  clientOrigin: string;
  executionMode: 'auto' | 'docker' | 'local';
  dockerRunnerImage: string;
  dockerBrowserRunnerImage: string;
  executionTimeoutMs: number;
  buildTimeoutMs: number;
  maxMemoryMb: number;
  maxCpus: number;
  maxPids: number;
  maxConcurrentJobs: number;
  maxProjectFiles: number;
  maxFileSizeBytes: number;
}

function parseNumber(val: string | undefined, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const rawMode = (process.env.EXECUTION_MODE || 'auto').toLowerCase();
const executionMode: 'auto' | 'docker' | 'local' =
  rawMode === 'docker' || rawMode === 'local' ? rawMode : 'auto';

export const config: ServerConfig = {
  port: parseNumber(process.env.PORT, 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  executionMode,
  dockerRunnerImage: process.env.DOCKER_RUNNER_IMAGE || 'devspace-java-runner:21',
  dockerBrowserRunnerImage:
    process.env.DOCKER_BROWSER_RUNNER_IMAGE || 'stackly-browser-runner:21',
  executionTimeoutMs: parseNumber(process.env.EXECUTION_TIMEOUT_MS, 30000),
  buildTimeoutMs: parseNumber(process.env.BUILD_TIMEOUT_MS, 120000),
  maxMemoryMb: parseNumber(process.env.MAX_MEMORY_MB, 512),
  maxCpus: parseNumber(process.env.MAX_CPUS, 1),
  maxPids: parseNumber(process.env.MAX_PIDS, 64),
  maxConcurrentJobs: parseNumber(process.env.MAX_CONCURRENT_JOBS, 8),
  maxProjectFiles: parseNumber(process.env.MAX_PROJECT_FILES, 200),
  maxFileSizeBytes: parseNumber(process.env.MAX_FILE_SIZE_BYTES, 524288),
};
