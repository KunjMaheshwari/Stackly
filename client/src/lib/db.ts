import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  CodeSnippet,
  DEFAULT_EDITOR_SETTINGS,
  EditorSettings,
  Project,
} from '@devspace/shared';

interface DevSpaceDB extends DBSchema {
  projects: {
    key: string;
    value: Project;
    indexes: { 'by-workspace': string; 'by-updated': number };
  };
  snippets: {
    key: string;
    value: CodeSnippet;
    indexes: { 'by-category': string };
  };
  settings: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = 'devspace-ide-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<DevSpaceDB>> | null = null;

function getDB(): Promise<IDBPDatabase<DevSpaceDB>> {
  if (!dbPromise) {
    dbPromise = openDB<DevSpaceDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('projects')) {
          const projectStore = db.createObjectStore('projects', { keyPath: 'id' });
          projectStore.createIndex('by-workspace', 'workspace');
          projectStore.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('snippets')) {
          const snippetStore = db.createObjectStore('snippets', { keyPath: 'id' });
          snippetStore.createIndex('by-category', 'category');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function listProjects(): Promise<Project[]> {
  const db = await getDB();
  const all = await db.getAll('projects');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getProject(id: string): Promise<Project | undefined> {
  const db = await getDB();
  return db.get('projects', id);
}

export async function saveProject(project: Project): Promise<void> {
  const db = await getDB();
  await db.put('projects', project);
}

export async function deleteProject(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('projects', id);
}

const DEFAULT_SNIPPETS: CodeSnippet[] = [
  {
    id: 'snip-fast-io',
    title: 'Fast I/O Reader',
    category: 'DSA',
    description: 'BufferedReader + StringTokenizer for competitive programming',
    code: `BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
StringTokenizer st = new StringTokenizer(br.readLine());`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'snip-explicit-wait',
    title: 'Selenium Explicit Wait',
    category: 'UI Testing',
    description: 'WebDriverWait for element visibility',
    code: `WebDriverWait wait = new WebDriverWait(driver, Duration.ofSeconds(10));
WebElement el = wait.until(ExpectedConditions.visibilityOfElementLocated(By.cssSelector("selector")));`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: 'snip-restassured-get',
    title: 'REST Assured GET Assertion',
    category: 'API Testing',
    description: 'Validate status code and JSONPath body field',
    code: `given()
    .spec(requestSpec)
.when()
    .get("/users/1")
.then()
    .statusCode(200)
    .body("id", equalTo(1));`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

export async function listSnippets(): Promise<CodeSnippet[]> {
  const db = await getDB();
  const existing = await db.getAll('snippets');
  if (existing.length === 0) {
    for (const s of DEFAULT_SNIPPETS) {
      await db.put('snippets', s);
    }
    return DEFAULT_SNIPPETS;
  }
  return existing.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveSnippet(snippet: CodeSnippet): Promise<void> {
  const db = await getDB();
  await db.put('snippets', snippet);
}

export async function deleteSnippet(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('snippets', id);
}

export async function loadEditorSettings(): Promise<EditorSettings> {
  const db = await getDB();
  const record = await db.get('settings', 'editor');
  if (record && typeof record.value === 'object' && record.value !== null) {
    return { ...DEFAULT_EDITOR_SETTINGS, ...(record.value as Partial<EditorSettings>) };
  }
  return DEFAULT_EDITOR_SETTINGS;
}

export async function saveEditorSettings(settings: EditorSettings): Promise<void> {
  const db = await getDB();
  await db.put('settings', { key: 'editor', value: settings });
}
