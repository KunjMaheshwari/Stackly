# Execution Engine

DevSpace IDE executes real Java 21, Maven, and Gradle workloads on the backend and streams interactive I/O to the browser over WebSockets.

## Execution Lifecycle

```mermaid
sequenceDiagram
    participant User as Browser (xterm.js)
    participant WS as TerminalWebSocket (/ws/execute)
    participant Mgr as ExecutionJobManager
    participant Sandbox as Docker Container / JDK 21

    User->>WS: { type: "start", action, buildTool, files }
    WS->>Mgr: startJob(options)
    Mgr->>Mgr: Validate file paths, sizes, pom.xml, build.gradle
    Mgr->>Mgr: Materialize ephemeral temp workspace
    Mgr->>Sandbox: Spawn isolated process / container
    Mgr-->>User: { type: "started", jobId, runtimeMode, command }
    Sandbox-->>User: { type: "stdout" | "stderr", data }
    User->>WS: { type: "stdin", data: "42\n" }
    WS->>Sandbox: Write directly to child stdin
    Sandbox-->>User: { type: "stdout", data: "Result: 84\n" }
    Sandbox-->>Mgr: Process exits
    Mgr->>Mgr: Parse javac diagnostics & Surefire/Gradle XML test reports
    Mgr->>Mgr: Remove temp workspace & container
    Mgr-->>User: { type: "diagnostics" / "test-results" / "exit", metrics }
```

## Supported Actions

| Action | Underlying Command |
| --- | --- |
| `compile` | `mkdir -p out && javac -d out <java-files>` |
| `run` | `mkdir -p out && javac -d out <java-files> && java -Xmx512m -cp out <MainClass>` |
| `mvn-clean` | `mvn -B clean` |
| `mvn-compile` | `mvn -B compile test-compile` |
| `mvn-test` | `mvn -B test` |
| `mvn-clean-test` | `mvn -B clean test` |
| `gradle-build` | `gradle --no-daemon build` |
| `gradle-test` | `gradle --no-daemon test` |

## Runtime Modes

- **`docker` (Production)**: Runs every job inside a fresh ephemeral container from `devspace-java-runner:21` with `--rm`, `--user 1001:1001`, CPU/memory/PID caps, dropped capabilities, and `no-new-privileges`.
- **`auto` (Default)**: Automatically uses Docker when the daemon is reachable and `devspace-java-runner:21` is built; falls back to local OpenJDK 21 / Maven / Gradle in isolated temp directories for local development.
- **`local` (Dev only)**: Uses local host `javac`, `java`, `mvn`, `gradle` with detached process groups for reliable termination.

## REST API Reference

- `GET /api/health` — Server status, active job count, and detected runtime capabilities (`docker`, `java`, `maven`, `gradle`).
- `GET /api/templates` — Metadata for all registered project templates.
- `POST /api/execute` — Non-interactive execution endpoint accepting `{ action, buildTool, mainClass?, stdin?, timeoutMs?, files }`.
- `POST /api/proxy` — Controlled HTTP proxy for the API Tester (`{ method, url, headers?, body? }`).
- `WS /ws/execute` — Streaming interactive execution protocol (`start`, `stdin`, `kill` <-> `started`, `stdout`, `stderr`, `diagnostics`, `test-results`, `exit`, `error`).
