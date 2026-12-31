import type { Monaco } from '@monaco-editor/react';
import type * as monacoEditor from 'monaco-editor';
import type { ProjectFile } from '@devspace/shared';

export interface JavaKnownSymbol {
  name: string;
  fqn: string;
  pkg: string;
  kind: 'class' | 'interface' | 'annotation';
  signature: string;
  doc: string;
}

export const JAVA_KNOWN_SYMBOLS: JavaKnownSymbol[] = [
  // java.util
  { name: 'ArrayList', fqn: 'java.util.ArrayList', pkg: 'java.util', kind: 'class', signature: 'class ArrayList<E> implements List<E>', doc: 'Resizable-array implementation of the List interface. O(1) amortized append, O(1) random access.' },
  { name: 'HashMap', fqn: 'java.util.HashMap', pkg: 'java.util', kind: 'class', signature: 'class HashMap<K, V> implements Map<K, V>', doc: 'Hash table based Map implementation. O(1) average get/put.' },
  { name: 'HashSet', fqn: 'java.util.HashSet', pkg: 'java.util', kind: 'class', signature: 'class HashSet<E> implements Set<E>', doc: 'Set implementation backed by a HashMap. O(1) average add/contains/remove.' },
  { name: 'LinkedList', fqn: 'java.util.LinkedList', pkg: 'java.util', kind: 'class', signature: 'class LinkedList<E> implements List<E>, Deque<E>', doc: 'Doubly-linked list implementation of List and Deque.' },
  { name: 'PriorityQueue', fqn: 'java.util.PriorityQueue', pkg: 'java.util', kind: 'class', signature: 'class PriorityQueue<E> extends AbstractQueue<E>', doc: 'Unbounded min-heap priority queue. O(log n) offer/poll, O(1) peek.' },
  { name: 'ArrayDeque', fqn: 'java.util.ArrayDeque', pkg: 'java.util', kind: 'class', signature: 'class ArrayDeque<E> implements Deque<E>', doc: 'Resizable-array Deque. Preferred over Stack and LinkedList for stacks and queues.' },
  { name: 'TreeMap', fqn: 'java.util.TreeMap', pkg: 'java.util', kind: 'class', signature: 'class TreeMap<K, V> implements NavigableMap<K, V>', doc: 'Red-Black tree based NavigableMap sorted by natural order or Comparator. O(log n) operations.' },
  { name: 'TreeSet', fqn: 'java.util.TreeSet', pkg: 'java.util', kind: 'class', signature: 'class TreeSet<E> implements NavigableSet<E>', doc: 'NavigableSet backed by TreeMap. O(log n) add/contains/ceiling/floor.' },
  { name: 'Arrays', fqn: 'java.util.Arrays', pkg: 'java.util', kind: 'class', signature: 'class Arrays', doc: 'Static utility methods for sorting, binarySearch, fill, copyOf, and toString on arrays.' },
  { name: 'Collections', fqn: 'java.util.Collections', pkg: 'java.util', kind: 'class', signature: 'class Collections', doc: 'Static utility methods for sorting, reversing, binarySearch, and immutable collections.' },
  { name: 'List', fqn: 'java.util.List', pkg: 'java.util', kind: 'interface', signature: 'interface List<E>', doc: 'Ordered collection (sequence) supporting positional access.' },
  { name: 'Map', fqn: 'java.util.Map', pkg: 'java.util', kind: 'interface', signature: 'interface Map<K, V>', doc: 'Object mapping unique keys to values.' },
  { name: 'Set', fqn: 'java.util.Set', pkg: 'java.util', kind: 'interface', signature: 'interface Set<E>', doc: 'Collection containing no duplicate elements.' },
  { name: 'Queue', fqn: 'java.util.Queue', pkg: 'java.util', kind: 'interface', signature: 'interface Queue<E>', doc: 'FIFO collection designed for holding elements prior to processing.' },
  { name: 'Deque', fqn: 'java.util.Deque', pkg: 'java.util', kind: 'interface', signature: 'interface Deque<E>', doc: 'Double-ended queue supporting insertion/removal at both ends.' },
  { name: 'Comparator', fqn: 'java.util.Comparator', pkg: 'java.util', kind: 'interface', signature: 'interface Comparator<T>', doc: 'Functional interface imposing a total ordering on objects.' },
  { name: 'Scanner', fqn: 'java.util.Scanner', pkg: 'java.util', kind: 'class', signature: 'class Scanner', doc: 'Text scanner for parsing primitive types and strings from InputStream/System.in.' },
  { name: 'StringTokenizer', fqn: 'java.util.StringTokenizer', pkg: 'java.util', kind: 'class', signature: 'class StringTokenizer', doc: 'Fast whitespace/delimiter tokenizer commonly used with BufferedReader in DSA.' },
  { name: 'Optional', fqn: 'java.util.Optional', pkg: 'java.util', kind: 'class', signature: 'class Optional<T>', doc: 'Container object which may or may not contain a non-null value.' },
  // java.io
  { name: 'BufferedReader', fqn: 'java.io.BufferedReader', pkg: 'java.io', kind: 'class', signature: 'class BufferedReader extends Reader', doc: 'Reads text from a character-input stream with buffering for fast I/O.' },
  { name: 'InputStreamReader', fqn: 'java.io.InputStreamReader', pkg: 'java.io', kind: 'class', signature: 'class InputStreamReader extends Reader', doc: 'Bridge from byte streams (e.g. System.in) to character streams.' },
  { name: 'IOException', fqn: 'java.io.IOException', pkg: 'java.io', kind: 'class', signature: 'class IOException extends Exception', doc: 'Signals that an I/O exception of some sort has occurred.' },
  // java.time & regex & stream
  { name: 'Duration', fqn: 'java.time.Duration', pkg: 'java.time', kind: 'class', signature: 'class Duration', doc: 'Time-based amount of time, such as Duration.ofSeconds(10).' },
  { name: 'Pattern', fqn: 'java.util.regex.Pattern', pkg: 'java.util.regex', kind: 'class', signature: 'class Pattern', doc: 'Compiled representation of a regular expression.' },
  { name: 'Matcher', fqn: 'java.util.regex.Matcher', pkg: 'java.util.regex', kind: 'class', signature: 'class Matcher', doc: 'Engine that performs match operations on a character sequence by interpreting a Pattern.' },
  { name: 'Collectors', fqn: 'java.util.stream.Collectors', pkg: 'java.util.stream', kind: 'class', signature: 'class Collectors', doc: 'Reduction operations for Java Streams (toList, groupingBy, joining).' },
  // Selenium
  { name: 'WebDriver', fqn: 'org.openqa.selenium.WebDriver', pkg: 'org.openqa.selenium', kind: 'interface', signature: 'interface WebDriver', doc: 'Selenium main browser automation interface.' },
  { name: 'By', fqn: 'org.openqa.selenium.By', pkg: 'org.openqa.selenium', kind: 'class', signature: 'abstract class By', doc: 'Mechanism used to locate elements within a document (By.id, By.cssSelector, By.xpath).' },
  { name: 'WebElement', fqn: 'org.openqa.selenium.WebElement', pkg: 'org.openqa.selenium', kind: 'interface', signature: 'interface WebElement', doc: 'Represents an HTML element in Selenium WebDriver.' },
  { name: 'WebDriverWait', fqn: 'org.openqa.selenium.support.ui.WebDriverWait', pkg: 'org.openqa.selenium.support.ui', kind: 'class', signature: 'class WebDriverWait', doc: 'Explicit wait utility polling until an ExpectedCondition is met.' },
  { name: 'ExpectedConditions', fqn: 'org.openqa.selenium.support.ui.ExpectedConditions', pkg: 'org.openqa.selenium.support.ui', kind: 'class', signature: 'class ExpectedConditions', doc: 'Common wait conditions for Selenium WebDriverWait.' },
  // Playwright
  { name: 'Playwright', fqn: 'com.microsoft.playwright.Playwright', pkg: 'com.microsoft.playwright', kind: 'interface', signature: 'interface Playwright extends AutoCloseable', doc: 'Playwright entry point to launch Chromium, Firefox, or WebKit browsers.' },
  { name: 'Browser', fqn: 'com.microsoft.playwright.Browser', pkg: 'com.microsoft.playwright', kind: 'interface', signature: 'interface Browser extends AutoCloseable', doc: 'Playwright browser instance for creating isolated BrowserContexts.' },
  { name: 'Page', fqn: 'com.microsoft.playwright.Page', pkg: 'com.microsoft.playwright', kind: 'interface', signature: 'interface Page', doc: 'Represents a single tab or popup window in Playwright.' },
  { name: 'Locator', fqn: 'com.microsoft.playwright.Locator', pkg: 'com.microsoft.playwright', kind: 'interface', signature: 'interface Locator', doc: 'Auto-waiting element locator in Playwright.' },
  // REST Assured
  { name: 'RestAssured', fqn: 'io.restassured.RestAssured', pkg: 'io.restassured', kind: 'class', signature: 'class RestAssured', doc: 'Entry point for REST Assured HTTP testing (given(), baseURI).' },
  { name: 'Response', fqn: 'io.restassured.response.Response', pkg: 'io.restassured.response', kind: 'interface', signature: 'interface Response', doc: 'HTTP response returned by REST Assured requests.' },
  { name: 'RequestSpecification', fqn: 'io.restassured.specification.RequestSpecification', pkg: 'io.restassured.specification', kind: 'interface', signature: 'interface RequestSpecification', doc: 'Reusable REST Assured request configuration (baseUri, headers, contentType).' },
  { name: 'JsonPath', fqn: 'io.restassured.path.json.JsonPath', pkg: 'io.restassured.path.json', kind: 'class', signature: 'class JsonPath', doc: 'Extracts typed values from JSON response bodies using path expressions.' },
  // TestNG
  { name: 'Test', fqn: 'org.testng.annotations.Test', pkg: 'org.testng.annotations', kind: 'annotation', signature: '@interface Test', doc: 'Marks a class or method as part of a TestNG test suite.' },
  { name: 'Assert', fqn: 'org.testng.Assert', pkg: 'org.testng', kind: 'class', signature: 'class Assert', doc: 'TestNG assertion methods (assertEquals, assertTrue, assertNotNull).' },
];

export interface IndexedJavaSymbol {
  name: string;
  kind: 'class' | 'method';
  packageName: string;
  fqn: string;
  signature: string;
  filePath: string;
  line: number;
  column: number;
}

let symbolIndexCache: { signature: string; symbols: IndexedJavaSymbol[] } | null = null;

export function indexProjectJavaSymbols(files: ProjectFile[]): IndexedJavaSymbol[] {
  const cacheSig = files
    .filter((f) => f.path.endsWith('.java'))
    .map((f) => `${f.path}:${f.updatedAt}:${f.content.length}`)
    .join('|');
  if (symbolIndexCache && symbolIndexCache.signature === cacheSig) {
    return symbolIndexCache.symbols;
  }

  const symbols: IndexedJavaSymbol[] = [];

  for (const file of files) {
    if (!file.path.endsWith('.java')) continue;
    const lines = file.content.split(/\r?\n/);
    const pkgMatch = /^\s*package\s+([\w.]+)\s*;/m.exec(file.content);
    const packageName = pkgMatch?.[1] ?? '';

    const classRegex =
      /\b(?:public\s+|protected\s+|private\s+|static\s+|final\s+|abstract\s+)*(class|interface|enum|record)\s+([A-Z]\w*)/;
    const methodRegex =
      /^\s*(?:public|protected|private)?\s*(?:static\s+)?(?:final\s+)?([\w<>\[\]., ?]+)\s+([a-z]\w*)\s*\(([^)]*)\)/;

    for (let i = 0; i < lines.length; i++) {
      const lineText = lines[i];
      const cm = classRegex.exec(lineText);
      if (cm) {
        const name = cm[2];
        symbols.push({
          name,
          kind: 'class',
          packageName,
          fqn: packageName ? `${packageName}.${name}` : name,
          signature: `${cm[1]} ${name}`,
          filePath: file.path,
          line: i + 1,
          column: lineText.indexOf(name) + 1,
        });
        continue;
      }

      const mm = methodRegex.exec(lineText);
      if (mm && !/^(if|for|while|switch|catch|return|new)$/.test(mm[2])) {
        const returnType = mm[1].trim();
        const name = mm[2];
        const params = mm[3].trim();
        symbols.push({
          name,
          kind: 'method',
          packageName,
          fqn: packageName ? `${packageName}.${name}` : name,
          signature: `${returnType} ${name}(${params})`,
          filePath: file.path,
          line: i + 1,
          column: lineText.indexOf(name) + 1,
        });
      }
    }
  }

  symbolIndexCache = { signature: cacheSig, symbols };
  return symbols;
}

/**
 * Organizes Java imports: adds missing imports for referenced JDK/framework/project types,
 * removes duplicates, and sorts imports cleanly.
 */
export function organizeJavaImports(content: string, projectFiles: ProjectFile[] = []): string {
  const lines = content.split(/\r?\n/);
  let packageLine: string | null = null;
  let packageName = '';
  const existingImports = new Set<string>();
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    const pkgMatch = /^package\s+([\w.]+)\s*;$/.exec(trimmed);
    if (pkgMatch && !packageLine) {
      packageLine = trimmed;
      packageName = pkgMatch[1];
      continue;
    }
    const impMatch = /^import\s+(static\s+)?([\w.*]+)\s*;$/.exec(trimmed);
    if (impMatch) {
      existingImports.add(trimmed);
      continue;
    }
    bodyLines.push(line);
  }

  // Strip leading blank lines from body
  while (bodyLines.length > 0 && bodyLines[0].trim() === '') {
    bodyLines.shift();
  }

  const bodyText = bodyLines.join('\n');

  // Check if wildcard import already covers a package
  const hasWildcard = (pkg: string) => existingImports.has(`import ${pkg}.*;`);

  // Detect referenced known JDK/framework symbols
  for (const sym of JAVA_KNOWN_SYMBOLS) {
    const tokenRegex = new RegExp(`\\b${sym.name}\\b`);
    if (tokenRegex.test(bodyText)) {
      if (!hasWildcard(sym.pkg)) {
        existingImports.add(`import ${sym.fqn};`);
      }
    }
  }

  // Detect referenced project classes from other packages
  const projectSymbols = indexProjectJavaSymbols(projectFiles);
  for (const sym of projectSymbols) {
    if (sym.kind !== 'class' || !sym.packageName || sym.packageName === packageName) continue;
    const tokenRegex = new RegExp(`\\b${sym.name}\\b`);
    if (tokenRegex.test(bodyText) && !hasWildcard(sym.packageName)) {
      existingImports.add(`import ${sym.fqn};`);
    }
  }

  // Sort imports: java.*, javax.*, third-party/project, static imports last
  const sortedImports = Array.from(existingImports).sort((a, b) => {
    const rank = (imp: string) => {
      if (imp.startsWith('import static ')) return 3;
      if (imp.startsWith('import java.')) return 0;
      if (imp.startsWith('import javax.')) return 1;
      return 2;
    };
    const r = rank(a) - rank(b);
    return r !== 0 ? r : a.localeCompare(b);
  });

  const parts: string[] = [];
  if (packageLine) parts.push(packageLine, '');
  if (sortedImports.length > 0) parts.push(...sortedImports, '');
  parts.push(...bodyLines);

  return parts.join('\n');
}

/**
 * Deterministic brace-aware Java source formatter respecting tabSize.
 */
export function formatJavaSource(content: string, tabSize = 4): string {
  const indentUnit = ' '.repeat(Math.max(2, tabSize));
  const lines = content.split(/\r?\n/);
  const result: string[] = [];
  let depth = 0;
  let inBlockComment = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === '') {
      // Collapse consecutive blank lines
      if (result.length > 0 && result[result.length - 1] !== '') {
        result.push('');
      }
      continue;
    }

    if (inBlockComment) {
      result.push(`${indentUnit.repeat(depth)} ${trimmed}`);
      if (trimmed.includes('*/')) inBlockComment = false;
      continue;
    }

    if (trimmed.startsWith('/*')) {
      result.push(`${indentUnit.repeat(depth)}${trimmed}`);
      if (!trimmed.includes('*/')) inBlockComment = true;
      continue;
    }

    // Decrease indent before lines starting with closing brace
    const startsWithClose = trimmed.startsWith('}');
    const effectiveDepth = startsWithClose ? Math.max(0, depth - 1) : depth;
    result.push(`${indentUnit.repeat(effectiveDepth)}${trimmed}`);

    // Count net braces outside strings & line comments
    const codePart = trimmed
      .replace(/\/\/.*$/, '')
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .replace(/'(?:\\.|[^'\\])*'/g, "''");

    let openCount = 0;
    let closeCount = 0;
    for (const ch of codePart) {
      if (ch === '{') openCount++;
      else if (ch === '}') closeCount++;
    }
    depth = Math.max(0, depth + openCount - closeCount);
  }

  return result.join('\n').trimEnd() + '\n';
}

function findImportInsertLine(model: monacoEditor.editor.ITextModel): number {
  const lineCount = model.getLineCount();
  let lastImport = 0;
  let packageLine = 0;
  for (let i = 1; i <= Math.min(lineCount, 60); i++) {
    const text = model.getLineContent(i).trim();
    if (text.startsWith('package ')) packageLine = i;
    else if (text.startsWith('import ')) lastImport = i;
  }
  if (lastImport > 0) return lastImport + 1;
  if (packageLine > 0) return packageLine + 1;
  return 1;
}

let providersRegistered = false;
let projectFilesGetter: () => ProjectFile[] = () => [];
let tabSizeGetter: () => number = () => 4;

export function registerJavaLanguageService(
  monaco: Monaco,
  getProjectFiles: () => ProjectFile[],
  getTabSize: () => number = () => 4
): void {
  projectFilesGetter = getProjectFiles;
  tabSizeGetter = getTabSize;
  if (providersRegistered) return;
  providersRegistered = true;

  // 1. Intelligent Java Completion + Auto-Import Suggestions
  monaco.languages.registerCompletionItemProvider('java', {
    triggerCharacters: ['.', '@'],
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const fullText = model.getValue();
      const insertLine = findImportInsertLine(model);

      const suggestions: monacoEditor.languages.CompletionItem[] = [];

      // Snippets
      const snippets = [
        { label: 'psvm', insertText: 'public static void main(String[] args) {\n\t$0\n}', detail: 'Main method' },
        { label: 'sout', insertText: 'System.out.println($0);', detail: 'Print line to stdout' },
        { label: 'serr', insertText: 'System.err.println($0);', detail: 'Print line to stderr' },
        { label: 'fori', insertText: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t$0\n}', detail: 'Indexed for loop' },
        { label: 'scanner', insertText: 'Scanner sc = new Scanner(System.in);\n$0', detail: 'Java Scanner' },
        { label: 'br', insertText: 'BufferedReader br = new BufferedReader(new InputStreamReader(System.in));\n$0', detail: 'Fast BufferedReader' },
        { label: 'testng-test', insertText: '@Test(description = "${1:Verify behavior}")\npublic void ${2:testMethod}() {\n\t$0\n}', detail: 'TestNG @Test method' },
      ];
      for (const s of snippets) {
        suggestions.push({
          label: s.label,
          kind: monaco.languages.CompletionItemKind.Snippet,
          insertText: s.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          detail: s.detail,
          range,
        });
      }

      // Known JDK & Automation Framework symbols with automatic import insertion
      for (const sym of JAVA_KNOWN_SYMBOLS) {
        const alreadyImported =
          fullText.includes(`import ${sym.fqn};`) || fullText.includes(`import ${sym.pkg}.*;`);
        suggestions.push({
          label: sym.name,
          kind:
            sym.kind === 'interface'
              ? monaco.languages.CompletionItemKind.Interface
              : monaco.languages.CompletionItemKind.Class,
          insertText: sym.name,
          detail: sym.fqn,
          documentation: { value: `**${sym.signature}**\n\n${sym.doc}` },
          range,
          additionalTextEdits: alreadyImported
            ? undefined
            : [
                {
                  range: {
                    startLineNumber: insertLine,
                    startColumn: 1,
                    endLineNumber: insertLine,
                    endColumn: 1,
                  },
                  text: `import ${sym.fqn};\n`,
                },
              ],
        });
      }

      // Project-wide indexed classes and methods
      const indexed = indexProjectJavaSymbols(projectFilesGetter());
      for (const sym of indexed) {
        suggestions.push({
          label: sym.name,
          kind:
            sym.kind === 'class'
              ? monaco.languages.CompletionItemKind.Class
              : monaco.languages.CompletionItemKind.Method,
          insertText: sym.kind === 'method' ? `${sym.name}($0)` : sym.name,
          insertTextRules:
            sym.kind === 'method'
              ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet
              : undefined,
          detail: `${sym.signature} (${sym.filePath})`,
          range,
        });
      }

      return { suggestions };
    },
  });

  // 2. Hover Documentation
  monaco.languages.registerHoverProvider('java', {
    provideHover: (model, position) => {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const known = JAVA_KNOWN_SYMBOLS.find((s) => s.name === word.word);
      if (known) {
        return {
          contents: [
            { value: `\`\`\`java\n${known.signature}\n\`\`\`` },
            { value: `${known.doc}\n\n*Package:* \`${known.pkg}\`` },
          ],
        };
      }

      const indexed = indexProjectJavaSymbols(projectFilesGetter()).find(
        (s) => s.name === word.word
      );
      if (indexed) {
        return {
          contents: [
            { value: `\`\`\`java\n${indexed.signature}\n\`\`\`` },
            { value: `Defined in \`${indexed.filePath}:${indexed.line}\`` },
          ],
        };
      }

      return null;
    },
  });

  // 3. Go to Definition (within active file & project-wide jump event)
  monaco.languages.registerDefinitionProvider('java', {
    provideDefinition: (model, position) => {
      const word = model.getWordAtPosition(position);
      if (!word) return null;

      const indexed = indexProjectJavaSymbols(projectFilesGetter());
      const match = indexed.find((s) => s.name === word.word);
      if (!match) return null;

      const currentPath = model.uri.path.replace(/^\/+/, '');
      if (currentPath === match.filePath || currentPath.endsWith(match.filePath)) {
        return {
          uri: model.uri,
          range: {
            startLineNumber: match.line,
            startColumn: match.column,
            endLineNumber: match.line,
            endColumn: match.column + match.name.length,
          },
        };
      }

      // Cross-file jump via DevSpace navigation event
      window.dispatchEvent(
        new CustomEvent('devspace:open-and-reveal', {
          detail: { file: match.filePath, line: match.line, column: match.column },
        })
      );
      return null;
    },
  });

  // 4. Find References (active file)
  monaco.languages.registerReferenceProvider('java', {
    provideReferences: (model, position) => {
      const word = model.getWordAtPosition(position);
      if (!word) return [];
      const matches = model.findMatches(
        `\\b${word.word}\\b`,
        false,
        true,
        true,
        null,
        false
      );
      return matches.map((m) => ({ uri: model.uri, range: m.range }));
    },
  });

  // 5. Rename Symbol (active file)
  monaco.languages.registerRenameProvider('java', {
    provideRenameEdits: (model, position, newName) => {
      const word = model.getWordAtPosition(position);
      if (!word || !/^[a-zA-Z_$][\w$]*$/.test(newName)) {
        return { edits: [] };
      }
      const matches = model.findMatches(
        `\\b${word.word}\\b`,
        false,
        true,
        true,
        null,
        false
      );
      return {
        edits: matches.map((m) => ({
          resource: model.uri,
          textEdit: { range: m.range, text: newName },
          versionId: model.getVersionId(),
        })),
      };
    },
  });

  // 6. Quick Fixes (Code Actions for javac diagnostics + Organize Imports)
  monaco.languages.registerCodeActionProvider('java', {
    provideCodeActions: (model, _range, context) => {
      const actions: monacoEditor.languages.CodeAction[] = [];
      const insertLine = findImportInsertLine(model);

      for (const marker of context.markers) {
        // Quick Fix: missing symbol -> add import
        const symMatch = /symbol:\s*(?:class|variable)\s+(\w+)/.exec(marker.message) ||
          /cannot find symbol.*\b([A-Z]\w*)\b/.exec(marker.message);
        if (symMatch) {
          const symName = symMatch[1];
          const known = JAVA_KNOWN_SYMBOLS.find((s) => s.name === symName);
          if (known) {
            actions.push({
              title: `Import '${known.fqn}'`,
              kind: 'quickfix',
              isPreferred: true,
              edit: {
                edits: [
                  {
                    resource: model.uri,
                    textEdit: {
                      range: {
                        startLineNumber: insertLine,
                        startColumn: 1,
                        endLineNumber: insertLine,
                        endColumn: 1,
                      },
                      text: `import ${known.fqn};\n`,
                    },
                    versionId: model.getVersionId(),
                  },
                ],
              },
            });
          }
        }

        // Quick Fix: missing semicolon
        if (marker.message.includes("';' expected")) {
          const lineLen = model.getLineMaxColumn(marker.startLineNumber);
          actions.push({
            title: "Insert missing ';'",
            kind: 'quickfix',
            edit: {
              edits: [
                {
                  resource: model.uri,
                  textEdit: {
                    range: {
                      startLineNumber: marker.startLineNumber,
                      startColumn: lineLen,
                      endLineNumber: marker.startLineNumber,
                      endColumn: lineLen,
                    },
                    text: ';',
                  },
                  versionId: model.getVersionId(),
                },
              ],
            },
          });
        }
      }

      // Always offer Organize Imports action
      const organized = organizeJavaImports(model.getValue(), projectFilesGetter());
      if (organized !== model.getValue()) {
        actions.push({
          title: 'Organize Java Imports',
          kind: 'source.organizeImports',
          edit: {
            edits: [
              {
                resource: model.uri,
                textEdit: { range: model.getFullModelRange(), text: organized },
                versionId: model.getVersionId(),
              },
            ],
          },
        });
      }

      return { actions, dispose: () => {} };
    },
  });

  // 7. Java Code Formatter
  monaco.languages.registerDocumentFormattingEditProvider('java', {
    provideDocumentFormattingEdits: (model) => {
      const formatted = formatJavaSource(model.getValue(), tabSizeGetter());
      return [{ range: model.getFullModelRange(), text: formatted }];
    },
  });
}
