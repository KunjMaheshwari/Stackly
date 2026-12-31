import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { FileExplorer } from '@/components/ide/FileExplorer';
import { InterviewTimer } from '@/components/dsa/InterviewTimer';
import { JsonFormatter } from '@/components/tools/JsonFormatter';
import { RegexTester } from '@/components/tools/RegexTester';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

describe('DevSpace Frontend Components & Workspaces', () => {
  beforeEach(() => {
    useWorkspaceStore.setState({
      projects: [],
      activeProjectId: null,
      saveStatus: 'saved',
      hydrated: true,
    });
  });

  it('renders Dashboard with Stackly branding and all three dedicated workspaces', () => {
    render(<Dashboard />);
    expect(screen.getByAltText('Stackly')).toBeInTheDocument();
    expect(screen.getByText('Your Personal Engineering Workspace')).toBeInTheDocument();
    expect(screen.getByTestId('workspace-card-dsa')).toBeInTheDocument();
    expect(screen.getByTestId('workspace-card-ui-testing')).toBeInTheDocument();
    expect(screen.getByTestId('workspace-card-api-testing')).toBeInTheDocument();
  });

  it('creates a DSA project and displays Main.java in FileExplorer', async () => {
    const project = await useWorkspaceStore.getState().createProject('dsa-java', 'TwoSum');
    expect(project.name).toBe('TwoSum');
    expect(project.files.some((f) => f.path === 'src/Main.java')).toBe(true);

    render(<FileExplorer />);
    expect(screen.getByTestId('file-node-src/Main.java')).toBeInTheDocument();
  });

  it('generates Selenium, Playwright, and REST Assured projects with all required files', async () => {
    const selenium = await useWorkspaceStore
      .getState()
      .createProject('selenium-maven', 'SeleniumFramework');
    expect(selenium.files.map((f) => f.path)).toEqual(
      expect.arrayContaining([
        'pom.xml',
        'testng.xml',
        'src/main/java/base/BaseTest.java',
        'src/main/java/drivers/DriverFactory.java',
        'src/main/java/pages/LoginPage.java',
        'src/main/java/utilities/ConfigReader.java',
        'src/test/java/tests/LoginTest.java',
        'src/test/resources/config.properties',
      ])
    );

    const playwright = await useWorkspaceStore
      .getState()
      .createProject('playwright-maven', 'PlaywrightFramework');
    expect(playwright.files.map((f) => f.path)).toEqual(
      expect.arrayContaining([
        'pom.xml',
        'testng.xml',
        'src/main/java/base/BaseTest.java',
        'src/main/java/pages/LoginPage.java',
        'src/test/java/tests/LoginTest.java',
      ])
    );

    const api = await useWorkspaceStore
      .getState()
      .createProject('restassured-maven', 'APIAutomationFramework');
    expect(api.files.map((f) => f.path)).toEqual(
      expect.arrayContaining([
        'pom.xml',
        'testng.xml',
        'src/main/java/base/BaseTest.java',
        'src/main/java/endpoints/UserEndpoints.java',
        'src/main/java/constants/APIConstants.java',
        'src/test/java/tests/UserAPITest.java',
      ])
    );
  });

  it('supports InterviewTimer start, pause, and reset', () => {
    vi.useFakeTimers();
    render(<InterviewTimer />);
    expect(screen.getByTestId('interview-timer-display')).toHaveTextContent('00:00:00');

    fireEvent.click(screen.getByTestId('timer-start'));
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByTestId('interview-timer-display')).toHaveTextContent('00:00:03');

    fireEvent.click(screen.getByTestId('timer-pause'));
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('interview-timer-display')).toHaveTextContent('00:00:03');

    fireEvent.click(screen.getByTestId('timer-reset'));
    expect(screen.getByTestId('interview-timer-display')).toHaveTextContent('00:00:00');
    vi.useRealTimers();
  });

  it('validates and formats JSON in JsonFormatter', () => {
    render(<JsonFormatter />);
    expect(screen.getByText('Valid JSON')).toBeInTheDocument();

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: '{invalid json' } });
    expect(screen.getByText('Invalid JSON')).toBeInTheDocument();
  });

  it('finds regex matches and capture groups in RegexTester', () => {
    render(<RegexTester />);
    expect(screen.getByText('2 found')).toBeInTheDocument();
    expect(screen.getByText(/Group 1: engineering/)).toBeInTheDocument();
  });

  it('persists file creation, rename, delete, folder creation, and notes across IndexedDB re-hydration', async () => {
    const store = useWorkspaceStore.getState();
    const project = await store.createProject('dsa-java', 'PersistTest');
    store.createFile('src/Helper.java', 'public class Helper {}');
    store.createFolder('src/models');
    store.renameFile('src/Helper.java', 'src/Utils.java');
    store.updateNotes({ timeComplexity: 'O(N log N)', edgeCases: 'Empty array' });
    await store.saveNow();

    // Simulate page reload by clearing in-memory Zustand state and re-hydrating from IndexedDB
    useWorkspaceStore.setState({ projects: [], activeProjectId: null, hydrated: false });
    await useWorkspaceStore.getState().hydrate();

    const reloaded = useWorkspaceStore.getState().projects.find((p) => p.id === project.id);
    expect(reloaded).toBeDefined();
    expect(reloaded?.files.some((f) => f.path === 'src/Utils.java')).toBe(true);
    expect(reloaded?.files.some((f) => f.path === 'src/Helper.java')).toBe(false);
    expect(reloaded?.files.some((f) => f.path === 'src/models/.gitkeep')).toBe(true);
    expect(reloaded?.notes.timeComplexity).toBe('O(N log N)');
  });

  it('round-trips project structure and metadata through ZIP import', async () => {
    const JSZip = (await import('jszip')).default;
    const { importProjectFromZip } = await import('@/lib/zip');

    const zip = new JSZip();
    zip.file('src/Main.java', 'public class Main { public static void main(String[] a) {} }');
    zip.file(
      '.devspace.json',
      JSON.stringify({ name: 'ZipRestored', workspace: 'dsa', buildTool: 'javac', notes: { observations: 'DP' } })
    );
    const blob = await zip.generateAsync({ type: 'blob' });
    const file = new File([blob], 'ZipRestored.zip', { type: 'application/zip' });

    const imported = await importProjectFromZip(file);
    expect(imported.name).toBe('ZipRestored');
    expect(imported.workspace).toBe('dsa');
    expect(imported.files.some((f) => f.path === 'src/Main.java')).toBe(true);
    expect(imported.notes.observations).toBe('DP');
  });

  it('organizes Java imports, formats Java code, and indexes project symbols', async () => {
    const { organizeJavaImports, formatJavaSource, indexProjectJavaSymbols } = await import(
      '@/lib/javaLanguageService'
    );

    const messy = `package com.demo;
import java.util.HashMap;
import java.util.HashMap;
public class Solver {
public List<Integer> run() {
ArrayList<Integer> list = new ArrayList<>();
HashMap<String, Integer> map = new HashMap<>();
return list;
}
}`;
    const organized = organizeJavaImports(messy, []);
    expect(organized).toContain('import java.util.ArrayList;');
    expect(organized).toContain('import java.util.HashMap;');
    expect(organized).toContain('import java.util.List;');
    expect(organized.match(/import java\.util\.HashMap;/g)?.length).toBe(1);

    const formatted = formatJavaSource(messy, 4);
    expect(formatted).toContain('    public List<Integer> run() {');
    expect(formatted).toContain('        ArrayList<Integer> list = new ArrayList<>();');

    const symbols = indexProjectJavaSymbols([
      { path: 'src/com/demo/Solver.java', content: messy, language: 'java', updatedAt: Date.now() },
    ]);
    expect(symbols.some((s) => s.kind === 'class' && s.name === 'Solver')).toBe(true);
    expect(symbols.some((s) => s.kind === 'method' && s.name === 'run')).toBe(true);
  });

  it('supports project rename, duplication, lastOpenedAt, and safe DSA Main.java reset', async () => {
    const store = useWorkspaceStore.getState();
    const proj = await store.createProject('dsa-java', 'OriginalDSA');
    store.updateFileContent('src/Main.java', 'public class Main { /* custom */ }');
    await store.renameProject(proj.id, 'RenamedDSA');
    expect(useWorkspaceStore.getState().projects.find((p) => p.id === proj.id)?.name).toBe(
      'RenamedDSA'
    );

    const copy = await store.duplicateProject(proj.id);
    expect(copy?.name).toBe('RenamedDSA Copy');
    expect(useWorkspaceStore.getState().projects.length).toBe(2);

    store.openProject(proj.id);
    expect(
      useWorkspaceStore.getState().projects.find((p) => p.id === proj.id)?.lastOpenedAt
    ).toBeDefined();

    // Reset DSA Main.java without deleting saved projects
    store.resetDsaMainFile();
    const active = useWorkspaceStore.getState().getActiveProject();
    expect(active?.files.find((f) => f.path === 'src/Main.java')?.content).toContain(
      'Hello from Stackly!'
    );
    expect(useWorkspaceStore.getState().projects.length).toBe(2);
  });

  it('manages debugger breakpoints and watch expressions in useDebugStore', async () => {
    const { useDebugStore } = await import('@/store/useDebugStore');
    const dbg = useDebugStore.getState();
    dbg.toggleBreakpoint('src/Main.java', 4);
    expect(useDebugStore.getState().breakpoints).toEqual([{ file: 'src/Main.java', line: 4 }]);

    dbg.toggleBreakpoint('src/Main.java', 4);
    expect(useDebugStore.getState().breakpoints).toEqual([]);

    dbg.addWatch('sum * 2');
    expect(useDebugStore.getState().watches).toEqual([{ expression: 'sum * 2' }]);
    dbg.removeWatch('sum * 2');
    expect(useDebugStore.getState().watches).toEqual([]);
  });

  it('indexes 1,000 Java files with symbol caching and formats a 5,000-line Java file quickly', async () => {
    const { indexProjectJavaSymbols, formatJavaSource } = await import(
      '@/lib/javaLanguageService'
    );

    const files = Array.from({ length: 1000 }, (_, i) => ({
      path: `src/pkg${i % 10}/Class${i}.java`,
      language: 'java',
      updatedAt: 1000 + i,
      content: `package pkg${i % 10};\npublic class Class${i} {\n  public int m${i}(int x) { return x + ${i}; }\n}\n`,
    }));

    const t0 = performance.now();
    const first = indexProjectJavaSymbols(files);
    const coldMs = performance.now() - t0;

    const t1 = performance.now();
    const second = indexProjectJavaSymbols(files);
    const warmMs = performance.now() - t1;

    expect(first.length).toBe(2000);
    expect(second).toBe(first); // exact cached reference
    expect(coldMs).toBeLessThan(500);
    expect(warmMs).toBeLessThan(50);

    const bigLines = ['public class Big {'];
    for (let i = 0; i < 4998; i++) bigLines.push(`int v${i} = ${i};`);
    bigLines.push('}');
    const tf0 = performance.now();
    const formatted = formatJavaSource(bigLines.join('\n'), 4);
    const fmtMs = performance.now() - tf0;
    expect(formatted).toContain('    int v0 = 0;');
    expect(fmtMs).toBeLessThan(500);
  });

  it('rejects ZIP path traversal, binary executables, and oversized files on import', async () => {
    const JSZip = (await import('jszip')).default;
    const { importProjectFromZip } = await import('@/lib/zip');

    // 1. Path traversal
    const traversalZip = new JSZip();
    traversalZip.file('../escape.java', 'public class Escape {}');
    const travFile = new File([await traversalZip.generateAsync({ type: 'blob' })], 'evil.zip');
    await expect(importProjectFromZip(travFile)).rejects.toThrow(/Unsafe file path/);

    // 2. Forbidden executable extension (.sh)
    const execZip = new JSZip();
    execZip.file('run.sh', '#!/bin/sh\necho pwn');
    const execFile = new File([await execZip.generateAsync({ type: 'blob' })], 'exec.zip');
    await expect(importProjectFromZip(execFile)).rejects.toThrow(/Unsupported binary or executable/);

    // 3. Oversized single file (>512 KB)
    const bigZip = new JSZip();
    bigZip.file('src/Huge.java', 'A'.repeat(600 * 1024));
    const bigFile = new File([await bigZip.generateAsync({ type: 'blob' })], 'huge.zip');
    await expect(importProjectFromZip(bigFile)).rejects.toThrow(/exceeds maximum allowed uncompressed size/);
  });
});
