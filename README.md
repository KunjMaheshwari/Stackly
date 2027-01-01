# Stackly

**Your Personal Engineering Workspace** — a browser-based Java workspace for DSA practice, UI automation, and API testing.

<div align="center">
  <img src="client/public/brand/stackly-logo.png" alt="Stackly" width="400" />
  <p><a href="https://stackly-ide.vercel.app/">Live frontend</a> · <a href="https://github.com/KunjMaheshwari/Stackly/issues">Issues</a> · <a href="https://github.com/KunjMaheshwari/Stackly/pulls">Pull requests</a></p>
</div>

> **Deployment status:** The frontend is published at https://stackly-ide.vercel.app/. The public Java execution backend is not deployed yet. Java execution, debugging, and other backend-dependent features require a reachable Stackly server. Help us bring the complete experience online.

## What Stackly offers

| Workspace | Capabilities |
| --- | --- |
| DSA | Monaco editor, Java 21 execution, custom stdin, stdout/stderr, compiler diagnostics and starter templates |
| Debugging | Breakpoints, stepping, variable inspection, call stack and watch expressions (when debugger service is available) |
| UI testing | Selenium + Java and Playwright + Java project templates |
| API testing | REST Assured Maven/Gradle templates and an HTTP request utility |
| Developer tools | JSON formatter, regex tester, Markdown preview, snippets and command palette |
| Workspace | File explorer, local autosave, themes, ZIP import/export |

A project template being available does not mean its browser automation runtime is deployed.

## Technology

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Monaco Editor, xterm.js, Zustand
- **Backend:** Node.js, Express, WebSockets, Zod
- **Runtime:** OpenJDK 21, Maven, Gradle, Docker
- **Persistence:** Browser IndexedDB
- **Tests:** Vitest, Testing Library, Playwright

## Architecture

```mermaid
flowchart LR
  Browser[Browser / React IDE] --> API[REST API]
  Browser <-->|WebSocket| WS[WebSocket Gateway]
  Browser --> IDB[IndexedDB]
  API --> Jobs[Execution and Debug Managers]
  WS --> Jobs
  Jobs --> Runner[Ephemeral Docker Runner]
  Runner --> Java[Java 21 / Maven / Gradle]
```

```text
client/       React application, editor, UI, browser persistence
server/       Express API, WebSocket services, execution and debugging
shared/       Shared types, validation, project and DSA templates
docker/       Java runner, browser runner, production images and proxy config
e2e/          Playwright end-to-end tests
```

See [ARCHITECTURE.md](./ARCHITECTURE.md), [EXECUTION_ENGINE.md](./EXECUTION_ENGINE.md), [PROJECT_TEMPLATES.md](./PROJECT_TEMPLATES.md), [SECURITY.md](./SECURITY.md), and [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md).

## Run locally

**Prerequisites:** Node.js 20+, npm, OpenJDK 21. Docker Engine and Docker Compose v2 are needed for isolated execution. Maven/Gradle are needed for those build workflows.

```bash
git clone https://github.com/KunjMaheshwari/Stackly.git
cd Stackly
npm run setup
npm run dev
```

`npm run setup` installs workspace dependencies, builds the shared package, and
creates `server/.env` from `.env.example` when it is missing. Review the generated
file before starting the development servers. Existing `server/.env` files are
never overwritten.

Open http://localhost:5173. The backend listens on port 4000 by default.

Build the Java runner before testing Docker execution:

```bash
npm run docker:build-runner
```

Build all workspaces with `npm run build`. The frontend can be explored without a backend, but Java execution and debugging require the backend and execution runtime.

## Configuration

Copy `.env.example` to `server/.env`. Never commit real secrets.

| Variable | Purpose |
| --- | --- |
| `PORT` | Backend HTTP/WebSocket port (default 4000) |
| `NODE_ENV` | Runtime environment |
| `CLIENT_ORIGIN` | Exact allowed frontend origin |
| `EXECUTION_MODE` | `auto`, `docker`, or development-only `local` |
| `DOCKER_RUNNER_IMAGE` | Java runner image |
| `EXECUTION_TIMEOUT_MS`, `BUILD_TIMEOUT_MS` | Run/build limits |
| `MAX_MEMORY_MB`, `MAX_CPUS`, `MAX_PIDS` | Per-job resource limits |
| `MAX_CONCURRENT_JOBS` | Concurrent job limit |
| `VITE_API_BASE_URL`, `VITE_WS_BASE_URL` | Optional frontend API/WebSocket bases (build-time values) |

## Tests

```bash
npm test
npm run build
npm run test:e2e
```

Some server integration tests require Java 21, Maven/Gradle, and/or Docker.

## Deployment and security

The frontend is deployed separately from the Docker execution service. A production backend requires a Linux host capable of running Docker containers; static/serverless frontend hosting cannot provide the Docker daemon required by the runner.

**The backend currently has no user authentication. Do not expose an unauthenticated execution API to the public internet.** Before unrestricted public access, add authentication, per-user quotas and rate limits, abuse controls, secure WebSocket authorization, monitoring, and strict network isolation.

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md). Current backend deployment and security work is tracked in [GitHub Issues](https://github.com/KunjMaheshwari/Stackly/issues).

## Contributing

Contributions are welcome across frontend, backend, Java execution, testing, documentation, accessibility, and deployment.

1. Read [CONTRIBUTING.md](./CONTRIBUTING.md) and relevant architecture/runtime docs.
2. Search issues and comment before starting substantial work.
3. Fork the repo and create a focused branch from `main`.
4. Add or update tests, run relevant checks, and run `npm run build`.
5. Open a PR with a summary, linked issue, and validation details.

Start with issues labelled **good first issue** or **help wanted**. Never commit credentials, real environment files, or personal data. Do not weaken sandboxing, resource limits, origin checks, path validation, or SSRF protections.

## License

**License selection is pending.** There is currently no `LICENSE` file. Until a license is added, do not assume the code is available for unrestricted reuse, redistribution, or commercial use. Contact the maintainer if you need permission.

## Maintainer

Created and maintained by [@KunjMaheshwari](https://github.com/KunjMaheshwari). Report bugs and request features through [GitHub Issues](https://github.com/KunjMaheshwari/Stackly/issues).
