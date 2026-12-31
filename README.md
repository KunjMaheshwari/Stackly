# Stackly

> **Your Personal Engineering Workspace**

**Stackly** is a minimalist, browser-based **Java 21 IDE** built for software engineers, SDE interview candidates, and QA automation engineers. It provides three dedicated workspaces—**DSA**, **UI Testing**, and **API Testing**—with Monaco Editor, interactive `xterm.js` terminal, real JDWP/jdb debugging, Eclipse JDT.LS language-server support, Maven & Gradle execution, Docker container sandboxing, and local IndexedDB persistence.

---

## Core Workspaces

| Workspace | Designed For | Highlights |
| --- | --- | --- |
| **DSA** | Technical interviews & algorithmic problem solving | Monaco Editor + Vim mode, interactive `stdin`/`stdout`/`stderr`, real JDWP debugger (breakpoints, step, variables, watch, call stack), Interview Timer, complexity notes, 13 editable DSA templates |
| **UI Testing** | Java browser automation frameworks | One-click **Selenium 4 + Java + TestNG** and **Playwright + Java + TestNG** Page Object Model projects with `pom.xml`, `testng.xml`, and XML test reports |
| **API Testing** | Java REST API automation | One-click **REST Assured + Maven** and **REST Assured + Gradle** projects with TestNG, Jackson, JSON Schema Validator, CRUD examples, and single-test execution |

## Built-In Developer Tools

- **JSON Formatter** (format, minify, validate)
- **Regex Tester** (matches, capture groups, Java `Pattern.compile(...)` escaping)
- **API Tester** (`GET`/`POST`/`PUT`/`PATCH`/`DELETE` via SSRF-hardened backend proxy)
- **Markdown Preview** (live GitHub Flavored Markdown)
- **Code Snippets Manager** (CRUD snippets with direct editor insertion)

---

## Getting Started (First-Time Users)

1. **Create a DSA Project:** On the Stackly dashboard, click **New** on the **DSA** card (or press `⌘N` / `Ctrl+N`), name your project, and click **Create Project**.
2. **Write & Run Java 21 Code:** Edit `src/Main.java` in Monaco Editor and press `⌘↵` / `Ctrl+Enter` (or click **Run**). Type interactive input directly in the Terminal or `stdin` bar.
3. **Debug with Real Breakpoints:** Click any line number in the editor gutter to place a red breakpoint dot, then click **Debug** to inspect live local variables, evaluate watch expressions, and step through call frames.
4. **Generate an Automation Framework:** Click **New** on **UI Testing** (Selenium or Playwright) or **API Testing** (REST Assured Maven or Gradle), edit the generated classes, and click **Run Tests** to view parsed TestNG/JUnit results.
5. **Back Up or Share:** Click the **Export ZIP** icon in the toolbar to download a `.zip` archive, or **Import** on the dashboard to restore any project.

---

## Local Development

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **OpenJDK 21** (`javac`, `java`, `jdb` on `PATH`)
- **Apache Maven 3.9+** (optional locally when using Docker runner)
- **Docker Engine 24+** (recommended locally; **required in production**)

### Setup & Run
```bash
npm install
cp .env.example .env
npm run build --workspace=shared
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API & WebSockets: `http://localhost:4000`

### Build Docker Sandbox Images
```bash
# Core Java 21 + Maven 3.9 + Gradle 8.12 runner (DSA, Maven, Gradle, API Testing)
npm run docker:build-runner

# Dedicated browser-automation runner (Playwright + Chromium + Maven)
npm run docker:build-browser-runner
```

### Run Automated Tests
```bash
npm run build      # Full TypeScript + Vite production build
npm test           # Shared, Server (Docker/JDK 21 + JDWP + Security), and Client Vitest suites
npm run test:e2e   # Live Chromium Playwright E2E suite
```

---

## Documentation Index

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture & monorepo layout
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Production deployment, HTTPS/WSS, and Docker Compose
- [SECURITY.md](./SECURITY.md) — Container isolation, SSRF, ZIP, WebSocket, and build-script security
- [EXECUTION_ENGINE.md](./EXECUTION_ENGINE.md) — Java 21, Maven, Gradle, and WebSocket streaming
- [PROJECT_TEMPLATES.md](./PROJECT_TEMPLATES.md) — Centralized project template registry
- [STACKLY_V8_BETA_READINESS_REPORT.md](./STACKLY_V8_BETA_READINESS_REPORT.md) — Beta readiness & verification matrix

---

## Troubleshooting

- **Docker execution required in production:** Ensure Docker Engine is running and `devspace-java-runner:21` is built (`npm run docker:build-runner`). `NODE_ENV=production` intentionally disables host execution fallback.
- **Playwright / Selenium tests in Docker:** Build `stackly-browser-runner:21` (`npm run docker:build-browser-runner`); Stackly automatically routes browser-automation projects to this profile.
- **WebSocket `403` in production:** Ensure `CLIENT_ORIGIN` in `.env` matches your exact browser origin (`https://your-domain.com`) and your reverse proxy forwards the `Origin` header.
- **Eclipse JDT.LS mode:** Set `JDTLS_BIN=/path/to/jdtls-1.43.0/bin/jdtls` (Java 21 compatible) to enable full Eclipse JDT.LS over `/ws/lsp`; otherwise Stackly automatically uses `javac -Xlint:all` + the client-side Java Language Service.
