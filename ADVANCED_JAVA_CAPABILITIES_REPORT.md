# DevSpace V3 — Advanced Java Engineering Report

## Executive Summary

DevSpace V3 introduces a **real JDWP/jdb Java Debugger**, a **JVM Language Server Bridge (`/ws/lsp` & `/api/lsp/analyze`)** supporting both Eclipse JDT.LS (when installed) and live OpenJDK 21 `javac -Xlint:all` diagnostics, enhanced **TestNG / JUnit 5 / Surefire / Gradle XML suite reporting**, and a minimalist Debugging UI integrated directly into Monaco Editor.

---

## 1. Real Java Debugger (JDWP + OpenJDK `jdb`)

### Architecture (`server/src/debug/JavaDebugSession.ts` & `/ws/debug`)
- Compiles project `.java` files with full debug tables (`javac -g -d out ...`) so local variables and line numbers are preserved.
- Launches the target JVM with JDWP bound **strictly to loopback ephemeral port** (`-agentlib:jdwp=transport=dt_socket,server=y,suspend=y,address=127.0.0.1:0`).
- Attaches OpenJDK 21 `jdb` internally on the backend; the JDWP port is **never exposed publicly or sent to the browser**.
- Streams structured JSON events over `/ws/debug` (`launched`, `paused`, `resumed`, `evaluated`, `stdout`, `stderr`, `terminated`, `error`).

### Verified Capabilities (Real JVM Integration Test)
- **Launch & Breakpoints:** Set breakpoint at `src/Main.java:4` (`Main.compute`), hit breakpoint on real JVM.
- **Call Stack Inspection (`where`):** Verified multi-frame stack (`[1] Main.compute`, `[2] Main.main`) with source file and line mapping.
- **Local Variable Inspection (`locals`):** Verified live local variable extraction (`sum = 25` before step, `doubled = 50` after step).
- **Watch Expression Evaluation (`eval`):** Verified real JVM expression evaluation (`sum * 3` -> `75`).
- **Stepping & Lifecycle Controls:** `Continue`, `Pause`, `Step Over` (`next`), `Step Into` (`step`), `Step Out` (`step up`), dynamic `Set/Remove Breakpoint`, `Stop`, and guaranteed process-group cleanup on WebSocket close or 5-minute session timeout.

### Minimalist Debugging UI (`DebugPanel.tsx` & `EditorPane.tsx`)
- **Gutter Breakpoints:** Click the Monaco Editor glyph margin to toggle red breakpoint dots.
- **Current Execution Line:** Highlighted execution line + gutter arrow when paused.
- **Debug Panel:** Compact toolbar, Variables list, Watch expressions input/results, clickable Call Stack (jumps Monaco directly to `file:line`), and Breakpoints list.

### Debugger Limitations
- Currently supports standalone Java / DSA projects (`buildTool === 'javac'`) directly via `javac -g` + `java -agentlib:jdwp=...`.
- Maven/Gradle Surefire forked-JVM debugging (`-Dmaven.surefire.debug`) is not yet wired to the UI toolbar.
- In production (`NODE_ENV=production`), debugging fails closed unless Docker sandboxing is active.

---

## 2. Java Language Server Bridge (`/ws/lsp` & `/api/lsp/analyze`)

### Implemented (`server/src/lsp/JavaLanguageServerBridge.ts`)
- **Eclipse JDT.LS Ready Bridge (`/ws/lsp`):** Detects `JDTLS_BIN` or `jdtls` on `PATH`; when present, spawns a real `jdtls` JVM process and bridges LSP JSON-RPC 2.0 `Content-Length` frames over WebSockets.
- **Real OpenJDK 21 `javac` Analysis (`POST /api/lsp/analyze` & `/ws/lsp`):** When `jdtls` is not installed on the host, runs real `javac -Xlint:all` in an ephemeral workspace to return JVM-verified compiler diagnostics along with detected `sourceRoots`, `testRoots`, and `resourceRoots`.
- **Client-Side Project-Wide Java Language Service (`javaLanguageService.ts`):** Provides autocomplete + auto-import insertion, Javadoc hover, Go to Definition (including cross-file jump), Find References, Rename Symbol, Quick Fixes, Organize Imports, and Java code formatting in Monaco.

### Honest Limitations
- **Eclipse JDT.LS is NOT pre-installed on this local machine (`jdtls not found`)**, so live `jdtls` JSON-RPC startup was not executed locally. Full Maven/Gradle JAR bytecode classpath type resolution requires installing Eclipse JDT.LS (`JDTLS_BIN=/path/to/jdtls`) on the backend host or inside the runner container.
- `/api/health` honestly reports `lsp.mode: "javac-jvm"` and `lsp.jdtlsAvailable: false` when `jdtls` is absent, and `lsp.mode: "jdtls"` when present.

---

## 3. Enhanced Test Reporting (`BuildOutputParser.ts` & `BottomPanel.tsx`)

- Parses `<testsuite name="...">`, `<testcase classname="..." name="..." time="...">`, `<failure>`, `<error>`, and `<skipped>` from **Maven Surefire (TestNG & JUnit 5)** and **Gradle** JUnit XML reports.
- Displays **Suite badge**, **Class**, **Method**, **Duration**, **Total / Passed / Failed / Skipped** counters, status filter pills, expandable **full stack traces**, and one-click **Source File Navigation**.

---

## 4. Security Controls

- **Unified WebSocket Upgrade Router (`WebSocketRouter.ts`):** Routes `/ws/execute`, `/ws/debug`, and `/ws/lsp` with production `Origin` validation against `CLIENT_ORIGIN` and `6 MB` `maxPayload` caps.
- **JDWP Isolation:** Strictly bound to `127.0.0.1:0` loopback; never exposed to external networks; production host fallback disabled; both `jdb` and debugged JVM process groups are killed (`SIGKILL`) on stop, timeout, or WebSocket disconnect.

---

## 5. Verification Results

Executed:
```bash
npm run build && npm test && npm run test:e2e
```

- **Production Build:** `shared`, `server`, and `client` — **PASSED**
- **Vitest Unit & Integration Suite:** **32/32 PASSED**
  - `@devspace/shared`: 9/9 passed
  - `@devspace/server`: 12/12 passed (including real `POST /api/lsp/analyze` and real JDWP/jdb breakpoint + variables + watch + step-over + call stack integration test)
  - `@devspace/client`: 11/11 passed (including `useDebugStore` breakpoints & watch expressions)
- **Playwright Live Browser E2E:** **2/2 PASSED**
