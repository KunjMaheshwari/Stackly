import fs from 'fs';
import path from 'path';
import type { CompilerDiagnostic, TestResultItem } from '@devspace/shared';

/**
 * Parses javac and Maven compiler error output into structured diagnostics.
 */
export function parseCompilerDiagnostics(output: string, workspaceDir?: string): CompilerDiagnostic[] {
  const diagnostics: CompilerDiagnostic[] = [];
  const lines = output.split(/\r?\n/);

  // Matches: src/Main.java:12: error: ';' expected
  // Or Maven: [ERROR] /tmp/.../src/Main.java:[12,5] ';' expected
  const javacRegex = /^(.+?\.java):(\d+):\s*(error|warning):\s*(.+)$/;
  const mavenRegex = /^\[(?:ERROR|WARNING)\]\s*(.+?\.java):\[(\d+),(\d+)\]\s*(.+)$/;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    let match = javacRegex.exec(line);
    if (match) {
      diagnostics.push({
        file: normalizeDiagnosticPath(match[1], workspaceDir),
        line: Number(match[2]),
        column: 1,
        severity: match[3] === 'warning' ? 'warning' : 'error',
        message: match[4].trim(),
      });
      continue;
    }

    match = mavenRegex.exec(line);
    if (match) {
      diagnostics.push({
        file: normalizeDiagnosticPath(match[1], workspaceDir),
        line: Number(match[2]),
        column: Number(match[3]),
        severity: line.startsWith('[WARNING]') ? 'warning' : 'error',
        message: match[4].trim(),
      });
    }
  }

  return diagnostics;
}

function normalizeDiagnosticPath(filePath: string, workspaceDir?: string): string {
  let cleaned = filePath.replace(/\\/g, '/');
  if (workspaceDir) {
    const normWs = workspaceDir.replace(/\\/g, '/').replace(/\/$/, '') + '/';
    if (cleaned.startsWith(normWs)) {
      cleaned = cleaned.slice(normWs.length);
    }
  }
  // Strip container prefix if present
  cleaned = cleaned.replace(/^\/workspace\//, '');
  return cleaned;
}

/**
 * Reads Surefire / Gradle JUnit XML reports from the workspace directory if present.
 */
export function parseTestReportsFromWorkspace(workspaceDir: string): TestResultItem[] {
  const results: TestResultItem[] = [];
  const candidateDirs = [
    path.join(workspaceDir, 'target', 'surefire-reports'),
    path.join(workspaceDir, 'build', 'test-results', 'test'),
  ];

  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    const entries = fs.readdirSync(dir);
    for (const entry of entries) {
      if (!entry.endsWith('.xml') || !entry.startsWith('TEST-')) continue;
      const xml = fs.readFileSync(path.join(dir, entry), 'utf-8');
      const suiteMatch = /<testsuite\b[^>]*\bname="([^"]+)"/.exec(xml);
      const suiteName = suiteMatch?.[1] ?? entry.replace(/^TEST-/, '').replace(/\.xml$/, '');
      const testcaseRegex = /<testcase\s+([^>]+?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
      let m: RegExpExecArray | null;
      while ((m = testcaseRegex.exec(xml)) !== null) {
        const attrs = m[1];
        const body = m[2] || '';
        const nameMatch = /name="([^"]+)"/.exec(attrs);
        const classMatch = /classname="([^"]+)"/.exec(attrs);
        const timeMatch = /time="([^"]+)"/.exec(attrs);

        const methodName = nameMatch?.[1] ?? 'unknown';
        const className = classMatch?.[1] ?? 'unknown';
        const durationMs = timeMatch ? Math.round(Number(timeMatch[1]) * 1000) : undefined;

        let status: 'passed' | 'failed' | 'skipped' = 'passed';
        let errorMessage: string | undefined;
        let stackTrace: string | undefined;

        if (/<(?:failure|error)\b/.test(body)) {
          status = 'failed';
          const msgMatch = /message="([^"]*)"/.exec(body);
          const rawTrace = body
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replace(/<[^>]+>/g, '')
            .trim();
          errorMessage = msgMatch?.[1] || rawTrace.split('\n')[0] || 'Test assertion failed';
          if (rawTrace) {
            stackTrace = rawTrace.slice(0, 4000);
          }
        } else if (/<skipped\b/.test(body)) {
          status = 'skipped';
        }

        results.push({ suiteName, className, methodName, status, durationMs, errorMessage, stackTrace });
      }
    }
  }

  return results;
}
