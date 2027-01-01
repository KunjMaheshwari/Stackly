# Contributing to Stackly

Thank you for considering a contribution. Contributions are welcome across the React frontend, Node.js backend, Java execution service, Docker infrastructure, tests, and documentation.

## Before you start

- Read the [README](./README.md), [architecture](./ARCHITECTURE.md), and relevant deployment/runtime docs.
- Search existing issues and pull requests before creating a new issue.
- For substantial changes, comment on the issue first and wait for maintainer alignment.
- Do not begin work on an issue already claimed by another contributor.

## Development setup

Requirements: Node.js 20+, npm, and OpenJDK 21. Docker Engine and Docker Compose v2 are required to test isolated execution.

```bash
git clone https://github.com/KunjMaheshwari/Stackly.git
cd Stackly
npm run setup
npm run dev
```

The setup command installs dependencies, builds the shared workspace, and creates
`server/.env` from `.env.example` only when that file does not already exist.

The frontend runs at `http://localhost:5173`; the backend defaults to port `4000`.

Build the Docker runner when testing isolated Java execution:

```bash
npm run docker:build-runner
```

## Contribution workflow

1. Fork the repository.
2. Create a focused branch from the latest `main`, e.g. `fix/websocket-reconnect` or `feat/backend-health-check`.
3. Keep the pull request focused on one issue.
4. Add or update tests for behavior changes.
5. Run relevant checks:
   ```bash
   npm test
   npm run build
   npm run test:e2e
   ```
6. Open a pull request against `main`, link the issue, and describe validation performed.

## Pull request expectations

Include what changed and why, the issue being addressed, screenshots for UI changes, commands/tests run, and any configuration or deployment impact. Avoid unrelated refactors, generated output, unnecessary dependency churn, and secrets.

## Security

Never commit API keys, passwords, access tokens, private certificates, real `.env` files, or personal data. Do not weaken sandboxing, resource limits, origin checks, path validation, or SSRF protections. Report suspected vulnerabilities privately using [SECURITY.md](./SECURITY.md), not in a public issue.

## Issue claiming and review

Comment on an issue with a short plan before starting. A `good first issue` label indicates a scoped task suitable for a newcomer; it does not guarantee that the issue is unclaimed. Maintainers review for correctness, security, tests, maintainability, and alignment with project direction.

## License status

A repository license has not yet been selected. Until a `LICENSE` file is committed, contributors should not assume the project is licensed for unrestricted reuse or redistribution.
