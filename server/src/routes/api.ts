import { Router, Request, Response } from 'express';
import dns from 'dns/promises';
import net from 'net';
import { z } from 'zod';
import {
  PROJECT_TEMPLATES,
  CompilerDiagnostic,
  ExecutionMetrics,
  TestResultItem,
} from '@devspace/shared';
import {
  detectRuntimeCapabilities,
  jobManager,
} from '../execution/ExecutionJobManager.js';
import {
  analyzeJavaProjectWithJavac,
  detectLspCapabilities,
} from '../lsp/JavaLanguageServerBridge.js';
import { getActiveDebugSessionCount } from '../debug/JavaDebugSession.js';

export const apiRouter = Router();

apiRouter.get('/health', (_req: Request, res: Response) => {
  const capabilities = detectRuntimeCapabilities();
  const lsp = detectLspCapabilities();
  res.json({
    status: 'ok',
    service: 'devspace-ide-server',
    activeJobs: jobManager.getActiveJobCount(),
    activeDebugSessions: getActiveDebugSessionCount(),
    capabilities,
    lsp,
    timestamp: new Date().toISOString(),
  });
});

apiRouter.post('/lsp/analyze', (req: Request, res: Response) => {
  const files = req.body?.files;
  if (!Array.isArray(files) || files.length === 0) {
    res.status(400).json({ error: 'files array is required' });
    return;
  }
  try {
    const result = analyzeJavaProjectWithJavac(files);
    res.json({ ...result, lsp: detectLspCapabilities() });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Analysis failed' });
  }
});

apiRouter.get('/templates', (_req: Request, res: Response) => {
  const templates = PROJECT_TEMPLATES.map((t) => ({
    id: t.id,
    name: t.name,
    defaultProjectName: t.defaultProjectName,
    description: t.description,
    workspace: t.workspace,
    language: t.language,
    javaVersion: t.javaVersion,
    buildTool: t.buildTool,
    dependencies: t.dependencies,
    defaultActiveFile: t.defaultActiveFile,
  }));
  res.json({ templates });
});

const executeSchema = z.object({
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
  buildTool: z.enum(['javac', 'maven', 'gradle']).default('javac'),
  mainClass: z.string().optional(),
  testFilter: z.string().optional(),
  stdin: z.string().optional(),
  timeoutMs: z.number().int().min(500).max(120000).optional(),
  files: z
    .array(
      z.object({
        path: z.string().min(1),
        content: z.string(),
      })
    )
    .min(1),
});

apiRouter.post('/execute', (req: Request, res: Response) => {
  const parsed = executeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid execution request',
      details: parsed.error.flatten(),
    });
    return;
  }

  const { action, buildTool, mainClass, testFilter, stdin, timeoutMs, files } = parsed.data;
  let stdout = '';
  let stderr = '';
  let diagnostics: CompilerDiagnostic[] = [];
  let testResults: TestResultItem[] = [];
  let responded = false;

  const job = jobManager.startJob({
    action,
    buildTool,
    mainClass,
    testFilter,
    files,
    timeoutMs,
    onStdout: (chunk) => {
      stdout += chunk;
    },
    onStderr: (chunk) => {
      stderr += chunk;
    },
    onDiagnostics: (d) => {
      diagnostics = d;
    },
    onTestResults: (r) => {
      testResults = r;
    },
    onExit: (metrics: ExecutionMetrics) => {
      if (responded) return;
      responded = true;
      res.json({
        stdout,
        stderr,
        diagnostics,
        testResults,
        metrics,
      });
    },
    onError: (message) => {
      if (responded) return;
      responded = true;
      res.status(400).json({ error: message });
    },
  });

  if (job && typeof stdin === 'string' && stdin.length > 0) {
    job.writeStdin(stdin.endsWith('\n') ? stdin : `${stdin}\n`);
    job.child?.stdin?.end();
  }
});

const proxySchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  url: z.string().url(),
  headers: z.record(z.string()).optional(),
  body: z.string().optional(),
});

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 0) return true; // 0.0.0.0/8
    if (parts[0] === 10) return true; // 10.0.0.0/8
    if (parts[0] === 127) return true; // 127.0.0.0/8 loopback
    if (parts[0] === 169 && parts[1] === 254) return true; // 169.254.0.0/16 link-local / metadata
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true; // 172.16.0.0/12
    if (parts[0] === 192 && parts[1] === 168) return true; // 192.168.0.0/16
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true; // CGNAT 100.64.0.0/10
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // fc00::/7 ULA
    if (lower.startsWith('fe80:')) return true; // fe80::/10 link-local
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice(7);
      if (net.isIPv4(mapped)) return isPrivateOrBlockedIp(mapped);
    }
    return false;
  }
  return true;
}

async function isBlockedProxyHost(hostname: string): Promise<boolean> {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.localhost') ||
    lower === '169.254.169.254' ||
    lower === 'metadata.google.internal' ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIP(lower)) {
    return isPrivateOrBlockedIp(lower);
  }
  try {
    const records = await dns.lookup(lower, { all: true });
    if (records.length === 0) return true;
    return records.some((r) => isPrivateOrBlockedIp(r.address));
  } catch {
    return false;
  }
}

apiRouter.post('/proxy', async (req: Request, res: Response) => {
  const parsed = proxySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid API proxy request', details: parsed.error.flatten() });
    return;
  }

  const { method, url, headers = {}, body } = parsed.data;
  let targetUrl: URL;
  try {
    targetUrl = new URL(url);
  } catch {
    res.status(400).json({ error: 'Invalid URL' });
    return;
  }

  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    res.status(400).json({ error: 'Only HTTP and HTTPS protocols are supported' });
    return;
  }

  if (await isBlockedProxyHost(targetUrl.hostname)) {
    res.status(403).json({ error: 'Target host is blocked by SSRF security policy' });
    return;
  }

  const startedAt = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    const fetchOptions: RequestInit = {
      method,
      headers,
      redirect: 'manual',
      signal: controller.signal,
    };

    if (method !== 'GET' && method !== 'DELETE' && body !== undefined && body !== '') {
      fetchOptions.body = body;
    }

    const upstream = await fetch(targetUrl.toString(), fetchOptions);
    clearTimeout(timer);

    const responseText = await upstream.text();
    const durationMs = Date.now() - startedAt;

    const responseHeaders: Record<string, string> = {};
    upstream.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    res.json({
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
      body: responseText,
      durationMs,
    });
  } catch (err: unknown) {
    const durationMs = Date.now() - startedAt;
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Upstream request failed',
      durationMs,
    });
  }
});
