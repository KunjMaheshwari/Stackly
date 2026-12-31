# DevSpace IDE — Production Deployment Guide

This guide covers deploying **DevSpace IDE** for real-world usage behind a public HTTPS URL with isolated Docker Java 21 execution.

---

## 1. Architecture Overview

```mermaid
flowchart LR
    User["Browser (HTTPS / WSS)"] --> Proxy["TLS Reverse Proxy (Nginx / Caddy / Cloud LB)"]
    Proxy -->|Static SPA| Client["Client Container (Nginx)"]
    Proxy -->|/api/* & /ws/*| Server["Backend Server (Node.js 22)"]
    Server -->|docker run --rm --user 1001| Runner["Ephemeral Runner Container (devspace-java-runner:21)"]
```

**Critical Production Rule:**  
When `NODE_ENV=production`, the backend **never** falls back to local host execution. If the Docker daemon or `devspace-java-runner:21` image is unavailable, execution fails closed with an explicit error.

---

## 2. Prerequisites

- Linux VM or dedicated execution host (recommended: 4+ vCPU, 8+ GB RAM, 30+ GB SSD)
- **Docker Engine 24+** and **Docker Compose v2**
- A domain name (e.g., `ide.example.com`) with DNS `A` / `AAAA` record pointing to your server
- TLS certificate (Let's Encrypt via Certbot/Caddy, or managed cloud load balancer TLS)

---

## 3. Step 1 — Build the Docker Runner Sandbox Image

The execution service spawns ephemeral containers from `devspace-java-runner:21` (OpenJDK 21 + Apache Maven 3.9.9 + Gradle 8.12, running as non-root `runner` UID `1001`):

```bash
docker build -t devspace-java-runner:21 ./docker/runner
```

Verify the image:
```bash
docker run --rm --user 1001:1001 devspace-java-runner:21 sh -c "javac -version && mvn -v && gradle -v"
```

> **Note for UI Testing (Selenium/Playwright) in Production:**  
> The default `devspace-java-runner:21` image compiles Selenium and Playwright projects cleanly. To execute headless browser tests inside containers, extend `docker/runner/Dockerfile` with Chromium/Playwright browser binaries (e.g., based on `mcr.microsoft.com/playwright/java:v1.49.0-jammy`) and pre-warm Maven dependencies.

---

## 4. Step 2 — Configure Production Environment Variables

Create a `.env` file on the server (never commit `.env` or secrets to Git):

```bash
NODE_ENV=production
PORT=4000
CLIENT_PORT=5173
SERVER_PORT=4000

# MUST match the exact public origin users open in their browser (scheme + host + optional port)
CLIENT_ORIGIN=https://ide.example.com

# Strict Docker isolation (mandatory in production)
EXECUTION_MODE=docker
DOCKER_RUNNER_IMAGE=devspace-java-runner:21

# Resource limits per execution container
EXECUTION_TIMEOUT_MS=30000
BUILD_TIMEOUT_MS=120000
MAX_MEMORY_MB=512
MAX_CPUS=1
MAX_PIDS=64
MAX_CONCURRENT_JOBS=8
MAX_PROJECT_FILES=200
MAX_FILE_SIZE_BYTES=524288
```

---

## 5. Step 3 — Deploy Backend & Frontend via Docker Compose

```bash
docker compose up -d --build
```

This starts:
- **`server`**: Production Node.js API & WebSocket service (`docker/server.Dockerfile`) on internal port `4000`, with a built-in Docker healthcheck against `/api/health`.
- **`client`**: Production Vite build served by Nginx (`docker/client.Dockerfile` + `docker/nginx.conf`) on port `5173` (configurable via `CLIENT_PORT`), proxying `/api/*` and `/ws/*` to `server:4000`.

### Alternative: Static Frontend Hosting (Vercel / Cloudflare Pages / S3+CloudFront)
If you host `client/dist` on a static CDN instead of the `client` Nginx container:
1. Build with `npm run build --workspace=shared && npm run build --workspace=client`.
2. Configure your CDN/reverse proxy to route `/api/*` and `/ws/*` to your backend server, or serve both under the same domain so WebSocket `Origin` matches `CLIENT_ORIGIN`.

---

## 6. Step 4 — HTTPS & WebSocket (`wss://`) Configuration

Terminate TLS at a reverse proxy (Nginx + Certbot, Caddy, or AWS ALB / Cloudflare) in front of the `client` container (or directly in front of `client` and `server`).

### Example Production Nginx TLS Site Config (`/etc/nginx/sites-available/devspace.conf`)

```nginx
server {
    listen 80;
    server_name ide.example.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name ide.example.com;

    ssl_certificate     /etc/letsencrypt/live/ide.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/ide.example.com/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;

    client_max_body_size 6m;

    # Frontend SPA
    location / {
        proxy_pass http://127.0.0.1:5173;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # REST API
    location /api/ {
        proxy_pass http://127.0.0.1:4000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 150s;
    }

    # Interactive Execution WebSocket (wss://)
    location /ws/ {
        proxy_pass http://127.0.0.1:4000/ws/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header Origin $http_origin;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
```

The frontend automatically selects `wss://` when loaded over `https://` (`client/src/lib/api.ts`).

---

## 7. Production Health Checks

### Backend Health Endpoint
```bash
curl -s https://ide.example.com/api/health | jq
```

Expected healthy production response:
```json
{
  "status": "ok",
  "service": "devspace-ide-server",
  "activeJobs": 0,
  "capabilities": {
    "activeMode": "docker",
    "dockerAvailable": true,
    "dockerImageAvailable": true
  }
}
```

Verify that:
- `capabilities.activeMode === "docker"`
- `capabilities.dockerAvailable === true`
- `capabilities.dockerImageAvailable === true`

### Container Status
```bash
docker compose ps
docker compose logs -f server
```

---

## 8. Troubleshooting

| Symptom | Cause | Resolution |
| --- | --- | --- |
| `Docker sandbox execution is required in production` | Docker daemon is stopped, socket not mounted, or `devspace-java-runner:21` not built | Run `docker build -t devspace-java-runner:21 ./docker/runner` and verify `/var/run/docker.sock` access in `server`. |
| WebSocket returns `403 Forbidden WebSocket origin` | `CLIENT_ORIGIN` does not match browser `Origin` header | Set `CLIENT_ORIGIN=https://your-exact-domain` (no trailing slash) and ensure Nginx passes `proxy_set_header Origin $http_origin;`. |
| WebSocket disconnects during long Maven builds | Reverse proxy idle timeout too low | Set `proxy_read_timeout 300s;` and `proxy_send_timeout 300s;` on `/ws/`. |
| First Playwright test times out at 120s | Cold download of `driver-bundle` + browser binaries | Increase `BUILD_TIMEOUT_MS` or pre-bake Playwright browsers in the runner image. |
| API Tester returns `403 Target host is blocked by SSRF security policy` | Request targets `localhost`, RFC1918 private IPs, or cloud metadata | Expected security behavior; test only public HTTP/HTTPS endpoints. |
