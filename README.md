<div align="center">
  <img src="client/public/brand/stackly-logo.png" alt="Stackly — Your personal engineering workspace" width="480" />

  <p><strong>One browser IDE for Java practice and test automation.</strong></p>
  <p>Prepare for DSA interviews, scaffold UI and API test projects, and run Java code in one workspace.</p>

  <p>
    <a href="https://github.com/KunjMaheshwari/Stackly"><img alt="GitHub repository" src="https://img.shields.io/badge/GitHub-Stackly-181717?logo=github"></a>
    <img alt="React 18" src="https://img.shields.io/badge/React-18-149ECA?logo=react&logoColor=white">
    <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white">
    <img alt="Java 21" src="https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white">
    <img alt="Docker" src="https://img.shields.io/badge/Docker-supported-2496ED?logo=docker&logoColor=white">
  </p>

  <p><a href="#getting-started">Get started</a> · <a href="#features">Features</a> · <a href="#architecture">Architecture</a> · <a href="#contributing">Contribute</a></p>
</div>

---

## Contents

- [Overview](#overview)
- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Usage](#usage)
- [API](#api)
- [Testing](#testing)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements and contact](#acknowledgements-and-contact)

## Overview

Stackly is a browser-based Java IDE with dedicated **DSA**, **UI testing**, and **API testing** workspaces. Projects and preferences stay in browser IndexedDB; a Node.js service runs and debugs Java locally during development or in isolated Docker containers.

Older repository documents refer to the app as **DevSpace IDE**; the current product branding is Stackly.

## Features

| Workspace | Included |
| --- | --- |
| **DSA** | Monaco editor, interactive Java terminal, 13 algorithm/data-structure starters, interview timer, and notes. |
| **UI testing** | Selenium + Java and Playwright + Java Maven project starters. |
| **API testing** | REST Assured + Java Maven/Gradle starters and an HTTP API tester. |

Also included: Java compiler diagnostics and debugging; project/file management with ZIP import/export; local autosave; snippets; themes; command palette and search; JSON, regex, and Markdown tools.

## Technology stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Monaco Editor, xterm.js, Zustand
- **Backend:** Node.js 22, Express, WebSockets, Zod
- **Java runner:** OpenJDK 21, Maven 3.9.9, Gradle 8.12
- **Storage:** Browser IndexedDB; no server-side application database
- **Infrastructure and tests:** Docker Compose, Nginx, Vitest, Testing Library, Playwright

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React IDE"] --> State["Zustand"]
    Editor["Monaco"] --> State
    State --> DB["IndexedDB"]
    Terminal["xterm.js"] <--> WS["WebSockets"]
  end
  subgraph Backend["Node.js / Express"]
    API["REST API"] --> Jobs["Execution and debug managers"]
    WS --> Jobs
    Jobs --> Shared["Shared validation and templates"]
  end
  UI --> API
  Jobs --> Runner["Ephemeral Docker runner or local JDK"]
```

`client/` owns the IDE and browser persistence; `server/` provides REST, WebSocket, execution, and debug services; `shared/` contains types, validators, and templates; `docker/` defines production images and Java runners.

More detail: [Architecture](./ARCHITECTURE.md) · [Execution Engine](./EXECUTION_ENGINE.md) · [Project Templates](./PROJECT_TEMPLATES.md) · [Security](./SECURITY.md) · [Deployment](./DEPLOYMENT_GUIDE.md).

## Project structure

```text
client/       React app, components, stores, browser utilities, tests
server/       Express API, execution/debug services, WebSockets, tests
shared/       Types, validation, DSA and project templates
docker/       Java and browser runners, production Dockerfiles, Nginx config
e2e/          Playwright end-to-end tests
```

## Getting started

**Requirements:** Node.js 20+ and npm 10+; OpenJDK 21 for local Java runs and server tests. Maven 3.9+ and Gradle 8+ are needed to run those build types on the host. Docker is optional for local development, but required for isolated/production execution.

```bash
git clone https://github.com/KunjMaheshwari/Stackly.git
cd Stackly
npm install
npm run build --workspace=shared
npm run dev
```

Open <http://localhost:5173>; the API listens on port `4000`. The shared workspace must be built before running the app.

Build the core Java runner with `npm run docker:build-runner`. To run Playwright Java tests with bundled browsers, build the browser runner with `npm run docker:build-browser-runner`. Set `EXECUTION_MODE=docker` in `server/.env` to require Docker; the default `auto` mode falls back to local Java tools during development.

Build all workspaces with `npm run build`. The server can be started with `npm run start --workspace=server`; the client build is written to `client/dist`.

## Configuration

Copy `.env.example` to `server/.env` for local server overrides. For Compose, copy it to the root `.env` and set the deployment values there.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | Backend HTTP/WebSocket port. |
| `NODE_ENV` | `development` | Production mode requires Docker and enforces the WebSocket origin. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed frontend origin in production. |
| `EXECUTION_MODE` | `auto` | `auto`, `docker`, or development-only `local`. |
| `DOCKER_RUNNER_IMAGE` | `devspace-java-runner:21` | Core isolated job image. |
| `DOCKER_BROWSER_RUNNER_IMAGE` | `stackly-browser-runner:21` | Optional browser-enabled job image. |
| `EXECUTION_TIMEOUT_MS` / `BUILD_TIMEOUT_MS` | `30000` / `120000` | Run and Maven/Gradle build timeouts. |
| `MAX_MEMORY_MB` / `MAX_CPUS` / `MAX_PIDS` | `512` / `1` / `64` | Core per-job resource limits. |
| `MAX_CONCURRENT_JOBS` | `8` | Concurrent execution limit. |
| `MAX_PROJECT_FILES` / `MAX_FILE_SIZE_BYTES` | `200` / `524288` | Project input limits. |
| `JDTLS_BIN` | unset | Optional Eclipse JDT Language Server path; otherwise the `javac` fallback is used. |
| `VITE_API_BASE_URL` / `VITE_WS_BASE_URL` | empty | Optional frontend API/WebSocket bases; empty uses same-origin. These are build-time values. |
| `CLIENT_PORT` / `SERVER_PORT` | `5173` / `4000` | Host ports in Docker Compose. |
| `DEVSPACE_URL` | `http://localhost:5173` | Optional Playwright test base URL. |

## Usage

Create a project from the DSA, UI Testing, or API Testing dashboard, edit files in Monaco, then run or test from the IDE. DSA sessions support interactive terminal input; the debugger supports breakpoints, stepping, variable inspection, and watch expressions. Projects autosave to the current browser profile; use ZIP export/import to back them up or move them between devices.

Shortcuts: `Ctrl/Cmd+S` save · `Ctrl/Cmd+Enter` run · `Ctrl/Cmd+Shift+P` or `Ctrl/Cmd+K` command palette · `Ctrl/Cmd+P` quick open.

## API

The backend API has no authentication. Restrict access before exposing it publicly.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health and runtime capabilities. |
| `GET` | `/api/templates` | Project template metadata. |
| `POST` | `/api/execute` | Compile/run Java or execute Maven/Gradle actions. |
| `POST` | `/api/lsp/analyze` | Analyze Java files and return diagnostics. |
| `POST` | `/api/proxy` | Controlled HTTP request for the API tester. |
| WebSocket | `/ws/execute` | Stream output; send stdin or cancel jobs. |
| WebSocket | `/ws/debug` | Control Java debugging sessions. |
| WebSocket | `/ws/lsp` | JDTLS bridge or `javac` fallback. |

Example execution request:

```bash
curl http://localhost:4000/api/execute \
  -H 'Content-Type: application/json' \
  -d '{"action":"run","buildTool":"javac","files":[{"path":"src/Main.java","content":"public class Main { public static void main(String[] a) { System.out.println(\"Hello, Stackly!\"); } }"}]}'
```

The response contains `stdout`, `stderr`, `diagnostics`, `testResults`, and `metrics`. Actions: `compile`, `run`, `mvn-clean`, `mvn-compile`, `mvn-test`, `mvn-clean-test`, `gradle-build`, `gradle-test`. The API proxy only permits HTTP(S) and blocks private and metadata destinations.

## Testing

```bash
npm test                 # shared, server, and client Vitest suites
npm run test:e2e          # Playwright end-to-end suite
npx playwright install chromium
```

Server tests require OpenJDK 21 and `jdb`; Maven/Gradle are needed for tests that exercise those build tools. `npm run build` builds all workspaces.

## Deployment

The Compose stack serves the client with Nginx and runs the API separately. Build the core Java runner before starting the stack:

```bash
npm run docker:build-runner
docker compose up -d --build
```

Build `stackly-browser-runner:21` separately with `npm run docker:build-browser-runner`; Playwright Java jobs use it when the image is available. Set `NODE_ENV=production`, `EXECUTION_MODE=docker`, and `CLIENT_ORIGIN` to the exact public origin. Put a TLS proxy in front for HTTPS/WSS.

The backend has Docker socket access and the API is unauthenticated: restrict it to trusted users. The browser runner supports Playwright; live Selenium runs may require adding ChromeDriver to the image.

## Roadmap

No maintained roadmap or planned feature list is present in the repository.

## Contributing

There is no repository-specific contribution guide. Suggested workflow: fork, branch from `main`, make a focused change, run relevant tests and builds, then open a pull request with a summary and validation details.

```bash
npm install
npm run build --workspace=shared
npm test
npm run build
```

## License

No `LICENSE` file or license metadata is present. Contact the maintainer for reuse and distribution terms.

## Acknowledgements and contact

Maintained at [KunjMaheshwari/Stackly](https://github.com/KunjMaheshwari/Stackly). Report issues via [GitHub Issues](https://github.com/KunjMaheshwari/Stackly/issues). See workspace manifests for the full dependency list.
