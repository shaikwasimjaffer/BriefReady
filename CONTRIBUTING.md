# Contributing to BriefReady

This guide explains how developers work on the `BriefReady` repository while keeping its architecture, security guarantees, and documentation consistent.

---

## 1. Repository Prerequisites & Branching

- **Required tools:** Git, **Java 21**, **Node.js 20+** (`npm`). Use `./mvnw` / `.\mvnw.cmd` rather than a globally installed Maven.
- **Active Round 3 Branch:** `round3-final-build`.
  ```bash
  git switch round3-final-build
  git pull origin round3-final-build
  ```
- **Branch Safety:** Do **not** merge into, rewrite, force-push, or directly modify `main` (which preserves the Round 2 baseline). Develop and verify changes on `round3-final-build` or feature branches forked from it.
- **Database-Free Architecture Rule:** BriefReady uses browser-side IndexedDB plus `InMemoryBriefReadyStore` in Spring Boot. Do not introduce PostgreSQL, JPA, Flyway, Redis, or external database services unless explicitly transitioning architecture.

---

## 2. Code Organization & Style Conventions

### Backend (`backend/src/main/java/com/briefready/backend/`)

- `controller/` — Thin REST controllers validating DTOs (`@Valid`) and resolving `@AuthenticationPrincipal` / IP limits.
- `service/` — Business logic, deterministic verification (`SourceIntegrityGateService`), Gemini extraction (`SpringAiGeminiExtractor`), PDF/DOCX exports, and PM provider HTTP client.
- `repository/` — `InMemoryBriefReadyStore` and repository adapters with bounded capacities (`MAX_PROJECTS`, `MAX_REVIEWS`, etc.).
- `dto/` & `domain/` — Java records and enums (`ProjectType`, `RequirementClassification`, `SemanticCategory`).
- **Conventions:** Never expose raw stack traces in responses (handle cleanly in `GlobalExceptionHandler`), preserve `SourceIntegrityGateService` determinism, and redact secrets cleanly in logs.

### Frontend (`frontend/src/`)

- `components/` — Modular React 19 functional components styled strictly with Tailwind CSS v4 monochrome design tokens (`index.css`).
- `api/` — `httpClient.js` (`ensureCsrfToken()`, `err.status`, `AbortController` timeouts) and typed API domain wrappers (`analysisClient.js`, `workspaceClient.js`, `collaborationClient.js`, `exportIntegrationClient.js`).
- `utils/` — `projectIndexedDb.js`, `stateSync.js`, `formatters.js`, `clipboard.js`.
- **Linting:** Must pass `npm run lint` (`eslint.config.js`, including React hooks and `preserve-caught-error` rules) with zero errors.

---

## 3. Verification Before Submitting a Change

Run these commands locally before opening a pull request or pushing updates:

### Backend Checks (`backend/`)

```bash
./mvnw test          # macOS / Linux
# OR
.\mvnw.cmd test      # Windows PowerShell
```

### Frontend Checks (`frontend/`)

```bash
npm run lint
npm test
npm run build
```

When changing REST endpoints, DTO fields, environment variables, or security rules, update [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md), [`docs/SECURITY.md`](docs/SECURITY.md), [`backend/.env.example`](backend/.env.example), and [`README.md`](README.md) in the same change.

---

## 4. Security & Secret Hygiene Checklist

- Never commit `.env`, `.env.*` (except `.env.example`), `apikey.txt`, private keys, or live tokens (`GEMINI_API_KEY`, Jira/Linear API tokens, `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`).
- Never place backend credentials in `VITE_*` variables.
- Run `git status` and `git diff` prior to committing to verify no secrets or unintended build artifacts (`backend/target/`, `frontend/dist/`, `node_modules/`) are tracked.

---

## 5. Licensing Status

This repository does not currently include a `LICENSE` file. Contributors should respect the repository owner's current licensing and hackathon submission terms before reusing or redistributing code outside authorized evaluation.
