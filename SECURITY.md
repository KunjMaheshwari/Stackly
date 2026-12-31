# Security Model

Executing untrusted Java code and build scripts in a browser-facing IDE requires defense-in-depth across input validation, process/container isolation, resource limits, and network controls.

## 1. Container Isolation (`EXECUTION_MODE=docker`)

Every execution job runs in a dedicated, ephemeral Docker container (`devspace-java-runner:21`) with:

- **Non-root user**: `--user 1001:1001` (`runner` user created in `docker/runner/Dockerfile`).
- **Dropped Linux capabilities**: `--cap-drop=ALL`.
- **No privilege escalation**: `--security-opt=no-new-privileges`.
- **Resource quotas**: `--cpus=1`, `--memory=512m`, `--pids-limit=64`.
- **Network isolation**: `--network=none` for DSA `javac`/`java` runs (Maven/Gradle builds use bridge networking only when resolving dependencies/running API tests).
- **No Docker socket in workloads**: User containers never mount `/var/run/docker.sock`.
- **Ephemeral workspaces**: Each job receives a unique temporary directory (`os.tmpdir()/devspace-job-<id>`) that is forcibly removed after process exit, timeout, or cancellation.
- **Forced container cleanup**: Both `--rm` and `docker rm -f <containerName>` on stop/timeout prevent orphaned containers.

## 2. Project & Build Script Validation

Before any file is written to disk or passed to a runner, `@devspace/shared`'s `validateProjectFiles()` enforces:

- **Path traversal prevention**: Rejects absolute paths, drive prefixes, null bytes, and `..` segments; additionally verifies resolved destination paths stay strictly inside `workspaceDir`.
- **File count & size limits**: Defaults to max 200 files and 512 KB per file.
- **Forbidden Maven plugins**: Blocks `exec-maven-plugin`, `maven-antrun-plugin`, `gmavenplus-plugin`, `groovy-maven-plugin`, `wagon-maven-plugin`, and `docker-maven-plugin` in `pom.xml`.
- **Forbidden Gradle arbitrary execution**: Blocks `Runtime.getRuntime()`, `ProcessBuilder`, `exec { ... }`, `commandLine`, and `.execute()` in `build.gradle` / `build.gradle.kts`.

## 3. Execution Timeouts & Concurrency Limits

- Wall-clock timeout enforcement (`EXECUTION_TIMEOUT_MS=30000` for runs, `BUILD_TIMEOUT_MS=120000` for builds).
- Concurrent job cap (`MAX_CONCURRENT_JOBS=8`) and Express API rate limiting (`120 req/min`).
- Detached process-group termination (`process.kill(-pid, 'SIGKILL')`) ensures child JVMs and subshells cannot outlive a cancelled or timed-out job.

## 4. API Proxy Safeguards

- Only `http:` and `https:` protocols are permitted.
- Cloud metadata endpoints (`169.254.169.254`, `metadata.google.internal`) are explicitly blocked.
- Upstream requests enforce a 15-second `AbortController` timeout.
- No infrastructure credentials or secrets are ever exposed to the frontend bundle.
