# Stackly Vercel Frontend Deployment Fix

## 1. Root Cause

The Vercel production build failed because the repository is an npm workspaces monorepo (`shared`, `server`, `client`) where `@devspace/client` depends on the local workspace package `@devspace/shared`, whose compiled output (`shared/dist/index.js` and `shared/dist/index.d.ts`) is gitignored.

When Vercel detected `client` as a standalone Vite app and ran `npm run build` (`tsc -b && vite build`) without building `@devspace/shared` from the monorepo root first:

1. **`TS2307: Cannot find module '@devspace/shared' or its corresponding type declarations`** occurred across every client file importing from `@devspace/shared`, because `shared/dist/index.d.ts` did not exist in a fresh checkout.
2. **`TS7006: Parameter '...' implicitly has an 'any' type`** cascaded across callbacks (`app.test.tsx`, `NewProjectDialog.tsx`, `DSATemplatesPanel.tsx`, `BottomPanel.tsx`, `CommandPalette.tsx`, `EditorPane.tsx`, `FileExplorer.tsx`, `RightPanel.tsx`, `MarkdownPreview.tsx`, `useDebugStore.ts`, `useExecutionStore.ts`, `useWorkspaceStore.ts`) because types imported from `@devspace/shared` degraded to `any`.
3. **`TS2322: Type 'string | number | symbol' is not assignable to type 'Key | null | undefined'`** occurred in `client/src/components/dsa/NotesPanel.tsx` (`key={field.key}`) because `keyof ProjectNotes` degraded to `keyof any` (`string | number | symbol`) when `ProjectNotes` could not be resolved from `@devspace/shared`.

Additionally, `shared/tsconfig.json` was not configured as a TypeScript `composite` project and `client/tsconfig.json` did not declare a project reference to `../shared`, so `tsc -b` inside `client/` could not automatically build `@devspace/shared`.

---

## 2. Files Modified

- **`shared/tsconfig.json`**
  - Enabled `"composite": true` and `"declarationMap": true` for TypeScript project references.
  - Added `"exclude": ["src/__tests__"]` so Vitest test files are not emitted into `shared/dist/`.
- **`client/tsconfig.json`**
  - Added `"references": [{ "path": "../shared" }]` so `tsc -b` automatically compiles `@devspace/shared` before type-checking `@devspace/client` (keeping `"strict": true` fully intact).
  - Added `"exclude": ["src/__tests__"]` from the production TypeScript build (test files remain independently covered by Vitest via `npm run test --workspace=client`).
- **`package.json` (root)**
  - Added `"build:client": "npm run build --workspace=@devspace/shared && npm run build --workspace=@devspace/client"` to build only the shared package and frontend without compiling the Express backend.
- **`vercel.json` (root)**
  - Added root-level Vercel configuration targeting only the Vite frontend (`client/dist`), using monorepo root workspace installation and `npm run build:client`, plus SPA catch-all rewrites to `/index.html`.
- **`.gitignore`**
  - Added `*.tsbuildinfo` so TypeScript incremental build metadata is never committed.

---

## 3. Vercel Configuration (`vercel.json`)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": "vite",
  "installCommand": "npm install",
  "buildCommand": "npm run build:client",
  "outputDirectory": "client/dist",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

### Required Vercel Dashboard Settings

In **Vercel Project Settings -> Build & Development Settings**:

| Setting | Value |
| --- | --- |
| **Root Directory** | *(Leave empty / `.` — Repository Root)* |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` (auto-read from `vercel.json`) |
| **Build Command** | `npm run build:client` (auto-read from `vercel.json`) |
| **Output Directory** | `client/dist` (auto-read from `vercel.json`) |
| **Node.js Version** | `20.x` or `22.x` |

> **Important:** Do **not** set Root Directory to `client`. Keeping Root Directory at the repository root allows Vercel to resolve the npm workspace dependency `@devspace/shared` and build `shared/` before `client/`. The `server/` directory is not deployed to Vercel.

---

## 4. Environment Variables

Configure these in **Vercel Project Settings -> Environment Variables** once your Docker-enabled backend VPS is live:

| Variable | Example Value | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `https://api.your-domain.com` | Backend REST API origin (`/api/health`, `/api/proxy`) |
| `VITE_WS_BASE_URL` | `wss://api.your-domain.com` | Backend WebSocket origin (`/ws/execute`, `/ws/debug`) |

On the **Docker VPS backend** (`.env`), set:

```env
NODE_ENV=production
EXECUTION_MODE=docker
CLIENT_ORIGIN=https://your-vercel-app.vercel.app
```

---

## 5. Local Verification Results

All checks below were run locally against the updated repository:

1. **Clean `@devspace/client` workspace build with wiped `shared/dist` and `client/dist`**:
   - Command: `rm -rf shared/dist client/dist shared/tsconfig.tsbuildinfo client/tsconfig.tsbuildinfo && npm run build --workspace=@devspace/client`
   - Result: **PASS** — `tsc -b` automatically built `shared/dist` via project references and Vite produced `client/dist` in `2.91s`.
2. **Clean Vercel-style root install + frontend build**:
   - Command: `rm -rf shared/dist client/dist shared/tsconfig.tsbuildinfo client/tsconfig.tsbuildinfo && npm install && npm run build:client`
   - Result: **PASS** — built `@devspace/shared` then `@devspace/client` in `2.67s`, outputting `client/dist/index.html`, `client/dist/assets/*`, and `client/dist/brand/*`.
3. **Full monorepo production build (`npm run build`)**: **PASS** (`shared`, `server`, `client`).
4. **Unit & Docker integration tests (`npm test`)**: **40/40 PASS** (`shared`: 11/11, `server`: 16/16, `client`: 13/13).
5. **Playwright E2E tests (`npm run test:e2e`)**: **3/3 PASS** (`16.2s`).

---

## 6. Remaining Deployment Requirements (Not Yet Verified on Live Vercel)

- **Push to GitHub**: Changes are committed locally on `main` and have **not** been pushed yet. Push to `origin/main` when ready to trigger a Vercel deployment.
- **Update Vercel Root Directory**: If the existing Vercel project currently has **Root Directory** set to `client`, clear it back to the repository root (`.`) before redeploying.
- **Live Vercel build & runtime verification**: Confirm the production build succeeds in Vercel's build environment after pushing.
- **Backend VPS connection**: Deploy `server/` + Docker runner images (`devspace-java-runner:21`, `stackly-browser-runner:21`) on a Docker-enabled VPS with HTTPS/WSS, then configure `VITE_API_BASE_URL` and `VITE_WS_BASE_URL` in Vercel and `CLIENT_ORIGIN` on the backend.
