import { copyFile, mkdir, access } from 'node:fs/promises';

const envExample = new URL('../.env.example', import.meta.url);
const serverDir = new URL('../server/', import.meta.url);
const serverEnv = new URL('../server/.env', import.meta.url);

await mkdir(serverDir, { recursive: true });
try {
  await access(serverEnv);
  console.log('server/.env already exists, leaving it unchanged.');
} catch {
  await copyFile(envExample, serverEnv);
  console.log('Created server/.env from .env.example. Review values before starting Stackly.');
}
