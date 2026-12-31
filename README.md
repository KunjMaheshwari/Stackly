# DevSpace IDE

> **One workspace. Every engineering problem.**

A production-quality, browser-based **Java 21 IDE** built for software engineers, SDE interview candidates, and QA/automation engineers. DevSpace IDE provides three dedicated engineering workspaces—**DSA**, **UI Testing**, and **API Testing**—backed by Monaco Editor, xterm.js, IndexedDB persistence, Maven/Gradle build integration, and a real remote Java 21 execution engine.

---

## Workspaces

1. **DSA** — Solve full-length technical interview problems with Monaco Editor (Java syntax highlighting, IntelliSense snippets, Vim mode, formatting, minimap), interactive `stdin`/`stdout`/`stderr` terminal, interview timer, structured complexity notes, and 13 editable starter templates.
2. **UI Testing** — Generate complete, immediately editable **Selenium + Java** or **Playwright + Java** Page Object Model automation frameworks with TestNG, WebDriverManager, `pom.xml`, and `testng.xml`.
3. **API Testing** — Generate complete **REST Assured + Java** frameworks (Maven or Gradle) with TestNG, Jackson, JSON Schema Validator, reusable `RequestSpecification`/`ResponseSpecification`, and full CRUD test examples.

## Built-in Developer Tools

- **JSON Formatter** (format, minify, validate, syntax errors)
- **Regex Tester** (matches, capture groups, Java `Pattern.compile(...)` escaping)
- **API Tester** (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, headers, query params, body, response status/headers/duration via secure backend proxy)
- **Markdown Preview** (live GitHub Flavored Markdown rendering)
- **Code Snippets Manager** (CRUD snippets organized by category, direct insertion into Monaco Editor)

---

## Quick Start (Local Development)

### Prerequisites

- **Node.js** 20+ and **npm** 10+
- **OpenJDK 21** (`javac` and `java` on `PATH`)
- **Apache Maven 3.9+** (for Maven builds)
- **Gradle 8+** (optional locally; included in the Docker runner image)
- **Docker** (recommended for isolated container execution; required in production)

### Installation

```bash
npm install
cp .env.example .env
npm run build --workspace=shared
```

### Build the Docker Runner Sandbox (Recommended)

```bash
npm run docker:build-runner
```

### Run DevSpace IDE

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API & WebSocket: `http://localhost:4000`

### Run Automated Tests

```bash
npm test          # Runs shared, server (real Java 21 & WS execution), and client Vitest suites
npm run build     # Full production build across all workspaces
npm run test:e2e  # Playwright E2E suite (requires Playwright browsers installed)
```

---

## Environment Variables

See `.env.example` for all supported options:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | Backend HTTP & WebSocket server port |
| `NODE_ENV` | `development` | `development` or `production` |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin in production |
| `EXECUTION_MODE` | `auto` | `docker` (strict), `auto` (Docker if available, else local JDK 21), `local` (dev only) |
| `DOCKER_RUNNER_IMAGE` | `devspace-java-runner:21` | Sandbox container image |
| `EXECUTION_TIMEOUT_MS` | `30000` | Timeout for `javac`/`java` runs |
| `BUILD_TIMEOUT_MS` | `120000` | Timeout for Maven/Gradle builds |
| `MAX_MEMORY_MB` | `512` | Container / JVM memory limit |
| `MAX_CPUS` | `1` | Container CPU quota |
| `MAX_PIDS` | `64` | Container process limit |
| `MAX_CONCURRENT_JOBS` | `8` | Concurrent execution cap |

---

## Deployment

Build the runner image and start the full stack with Docker Compose:

```bash
docker build -t devspace-java-runner:21 ./docker/runner
docker compose up -d --build
```

The Nginx container serves the React SPA on port `5173` and proxies `/api/*` and `/ws/*` to the backend execution server.

---

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, data flow, and component structure
- [PROJECT_TEMPLATES.md](./PROJECT_TEMPLATES.md) — Centralized project template engine & generated structures
- [EXECUTION_ENGINE.md](./EXECUTION_ENGINE.md) — Java 21, Maven, Gradle, WebSocket streaming, and Docker sandbox
- [SECURITY.md](./SECURITY.md) — Threat model, container hardening, and validation policies

## Known Limitations

- **Headless Browser Execution in UI Testing**: Selenium and Playwright projects compile and execute via Maven/TestNG, but running live browser tests requires Chrome/Chromium or Playwright browser binaries installed in the execution environment (e.g., an extended Playwright/Selenium runner image).
- **Local Gradle**: If Docker is stopped and `gradle` is not installed on the host, Gradle build commands report an actionable setup message rather than failing silently.
- **No Cloud Sync**: V1 intentionally stores projects locally in browser IndexedDB without authentication. Use **Export ZIP** / **Import ZIP** to back up or move projects across devices.
