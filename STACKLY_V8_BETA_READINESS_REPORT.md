# Stackly V8 — Public Beta Readiness Report

**Report Date:** 2027-01-01  
**Product:** Stackly — *Your Personal Engineering Workspace*  
**Final Baseline:** Production build PASS · **40/40** Vitest tests PASS (with live Docker execution) · **3/3** Playwright Chromium E2E PASS · Real Docker Playwright Browser Tests (`2/2`) PASS.

---

## Verification Matrix

| Capability | Implemented | Locally Verified | Docker Verified | Browser Verified | Publicly Deployed |
| --- | :---: | :---: | :---: | :---: | :---: |
| Java 21 DSA compile & execute + interactive `stdin` | Yes | Yes | Yes (`devspace-java-runner:21`, `--read-only`, `--network=none`) | Yes (Chromium) | Not Yet |
| Real JDWP/jdb Debugger (breakpoints, step, locals, watch, stack, NPE) | Yes | Yes | Host-loopback JDWP (Docker-gated in prod) | Yes (Chromium) | Not Yet |
| Eclipse JDT.LS `1.43.0` LSP bridge (`/ws/lsp`) | Yes | Yes (58 Java 21 completions) | Ready (`JDTLS_BIN`) | Client Java LS active | Not Yet |
| Maven REST Assured (`6/6` CRUD tests + Surefire XML) | Yes | Yes | Yes (`devspace-java-runner:21`, `20.1s`) | Yes (template + UI) | Not Yet |
| Gradle REST Assured (`6/6` CRUD tests + JUnit XML) | Yes | Yes (`10s`) | Yes (`devspace-java-runner:21`, `26.6s`) | Yes (template + UI) | Not Yet |
| Playwright + Java UI Testing (`2/2` headless Chromium tests + XML) | Yes | Yes (`25.9s`) | **Yes (`stackly-browser-runner:21`, `54.7s`, `2/2` passed)** | Yes (template + UI) | Not Yet |
| Selenium + Java UI Testing (`3/3` headless Chrome tests + XML) | Yes | Yes (`15.5s` / `25.5s`) | Compile verified (`18.8s`); live ChromeDriver inside Docker requires Chrome/ChromeDriver added to browser runner | Yes (template + UI) | Not Yet |
| IndexedDB persistence & ZIP export/import + ZIP security | Yes | Yes | N/A (browser-side) | Yes (Chromium) | Not Yet |
| Server-side binary/magic-byte & build-script validation | Yes | Yes | Yes | N/A | Not Yet |
| Stackly brand identity, motion system, reduced-motion, ARIA alerts | Yes | Yes | N/A | Yes (Chromium) | Not Yet |
| Cross-browser compatibility (Chrome / Firefox / Safari) | Yes | Chromium PASS | N/A | Chromium **3/3 PASS**; Firefox & Safari **Not Verified** | Not Yet |

---

## 1. Phase 2 — Docker Browser Automation Profile (`stackly-browser-runner:21`)

- Created dedicated browser-automation sandbox image [docker/runner-browser/Dockerfile](file:///Users/kunjmaheshwari/Desktop/IDE/docker/runner-browser/Dockerfile) based on `mcr.microsoft.com/playwright/java:v1.49.0-jammy` (OpenJDK 21.0.5 + Maven 3.9.6 + pre-installed Chromium/Firefox/WebKit + non-root `runner` UID `1001`).
- Updated [ExecutionJobManager.ts](file:///Users/kunjmaheshwari/Desktop/IDE/server/src/execution/ExecutionJobManager.ts) to route browser-automation projects automatically to `stackly-browser-runner:21` with isolated profile limits (`--memory=2048m`, `--shm-size=512m`, `--pids-limit=256`, `--cap-drop=ALL`, `--security-opt=no-new-privileges`) without weakening the strict DSA profile (`--read-only`, `--network=none`, `--memory=512m`, `--pids-limit=64`).
- **Actual Docker Verification:**
  - `PlaywrightFramework` executed `mvn test` inside `stackly-browser-runner:21` (`exitCode: 0`, `54.7s`).
  - `tests.LoginTest.testLoginPageTitle` (**PASSED**, 2440ms) & `tests.LoginTest.testLoginSubmission` (**PASSED**, 2654ms) parsed from Surefire XML.
  - `LEFTOVER CONTAINERS: NONE`.

---

## 2. Phase 3 — Server-Side Security Hardening

- **Server-Side Binary & Null-Byte Rejection (`shared/src/security/validator.ts`):** Backend now inspects uploaded file contents directly (not just filenames or frontend ZIP checks), rejecting ELF (`\x7fELF`), PE (`MZ\x90`), ZIP (`PK\x03\x04`), and null-byte payloads.
- **Legitimate Java Dependencies Policy:** External Maven/Gradle JAR dependencies are declared safely in `pom.xml` / `build.gradle` and resolved inside isolated Docker containers during builds, rather than allowing arbitrary raw `.jar` binary uploads into user workspaces.
- **Accessibility Polish (`Phase 5`):** Added `role="alert"` + `aria-live="assertive"` to error banners (`Dashboard.tsx`, `DebugPanel.tsx`) and focus restoration on modal close (`Dialog.tsx`).
- **Onboarding & Documentation (`Phase 7`):** Rewrote [README.md](file:///Users/kunjmaheshwari/Desktop/IDE/README.md) with a complete first-time user getting-started guide, workspace overview, local dev setup, Docker runner commands, documentation index, and troubleshooting.

---

## 3. Remaining Limitations & Beta Blockers

1. **Cross-Browser E2E (Firefox & Safari):** Chromium E2E is **3/3 PASS**. Playwright's cached `firefox-1466` binary hung on browser launch on macOS 27 arm64, and Safari/WebKit was not tested locally. Recommend running CI cross-browser checks on Linux/macOS GitHub Actions runners before GA.
2. **Selenium Live Browser Inside Docker:** `stackly-browser-runner:21` verifies Playwright Java live browser tests (`2/2 PASS`). Running Selenium ChromeDriver inside the same container requires adding `chromium-driver` or pointing `DriverFactory` to Playwright's bundled Chromium binary.
3. **Public Deployment & TLS (`https://` / `wss://`):** Not yet deployed to a public cloud host; follow [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) and verify `GET https://<domain>/api/health` (`activeMode: "docker"`, `dockerAvailable: true`, `dockerImageAvailable: true`, `dockerBrowserImageAvailable: true`) upon launch.

---

## 4. Final Regression Verification (`npm run build && npm test && npm run test:e2e`)

- **Production build** (`shared`, `server`, `client`): **PASSED**
- **Vitest suite:** **40/40 PASSED** (`shared` 11/11, `server` 16/16 executing inside live Docker containers, `client` 13/13)
- **Playwright Chromium E2E:** **3/3 PASSED**
