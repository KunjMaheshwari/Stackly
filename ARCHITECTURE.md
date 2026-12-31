# DevSpace IDE Architecture

## High-Level System Overview

```mermaid
flowchart LR
    subgraph Browser["Browser (React + TypeScript + Vite)"]
        UI["IDE Shell (Cursor-inspired UI)"]
        Monaco["Monaco Editor + Vim Mode"]
        XTerm["xterm.js Interactive Terminal"]
        Zustand["Zustand Stores"]
        IDB["IndexedDB (Projects, Notes, Snippets, Settings)"]
        Zip["JSZip Export / Import"]
    end

    subgraph Backend["Node.js + Express + TypeScript Server"]
        API["REST API (/api/health, /api/execute, /api/proxy, /api/templates)"]
        WSS["WebSocket Server (/ws/execute)"]
        Sec["Security Validator"]
        Mgr["ExecutionJobManager"]
        Parser["Diagnostics & TestNG Report Parser"]
    end

    subgraph Sandbox["Isolated Execution Environment"]
        Docker["Docker Container (devspace-java-runner:21, non-root)"]
        JDK["OpenJDK 21 / Maven 3.9 / Gradle 8"]
    end

    UI --> Zustand
    Monaco --> Zustand
    Zustand --> IDB
    Zustand --> Zip
    XTerm <--> WSS
    UI --> API
    WSS --> Mgr
    API --> Mgr
    Mgr --> Sec
    Mgr --> Docker
    Docker --> JDK
    Mgr --> Parser
```

## Monorepo Layout

- **`shared/` (`@devspace/shared`)**: Single source of truth for TypeScript domain models, the centralized Project Template Registry, 13 DSA templates, and security validators shared by both frontend and backend.
- **`server/` (`@devspace/server`)**: Express + WebSocket execution service. Manages ephemeral workspaces, container/process lifecycles, streaming I/O, timeouts, Maven/Gradle builds, and the controlled HTTP proxy for the API Tester.
- **`client/` (`@devspace/client`)**: React 18 + Tailwind CSS + Monaco Editor + xterm.js + Zustand + IndexedDB frontend with resizable panels (`react-resizable-panels`).
- **`docker/`**: Non-root OpenJDK 21 + Maven + Gradle runner image (`docker/runner/Dockerfile`), server/client production Dockerfiles, and Nginx reverse proxy config.
- **`e2e/`**: Playwright end-to-end test suite.

## State Management & Persistence

1. **`useWorkspaceStore`**: Owns projects, open tabs, active file, file tree mutations, notes, and debounced autosave (650ms) to IndexedDB (`devspace-ide-db`).
2. **`useExecutionStore`**: Owns the active WebSocket session, streaming output to `xterm.js` and the Output log, compiler diagnostics (Problems panel + Monaco markers), TestNG/JUnit test results, and execution metrics.
3. **`useUIStore`**: Owns theme (`dark`/`light`), Monaco editor settings (persisted in IndexedDB), panel visibility, Command Palette, Quick Open, and Developer Tools modal state.
4. **`useToolsStore`**: Owns Code Snippets CRUD persisted in IndexedDB.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Cmd/Ctrl + S` | Save project immediately to IndexedDB |
| `Cmd/Ctrl + Enter` | Compile & Run (or run Maven/Gradle tests) |
| `Cmd/Ctrl + Shift + P` / `Cmd/Ctrl + K` | Open Command Palette |
| `Cmd/Ctrl + P` | Quick File Navigation |
| `Cmd/Ctrl + F` | Find in active Monaco Editor file |
| `Cmd/Ctrl + Shift + F` | Global Search across all project files |
