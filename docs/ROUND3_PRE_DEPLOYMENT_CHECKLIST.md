# BriefReady Round 3 — Pre-Deployment Audit & Checklist

- **Branch:** `round3-final-build` (HEAD: `13ba564`)
- **Round 2 Baseline (`main` & `origin/main`):** `b2ed337` (untouched)
- **Audit Scope:** Read-only verification prior to merging/pushing or modifying Render/Vercel production services.

---

## 1. Verified Facts

- **Git Integrity:**
  - `git status --short` is clean; no uncommitted changes (`HealthController.java` is unmodified).
  - `main` and `origin/main` remain at `b2ed337`.
  - `apikey.txt` is untracked and gitignored (`len=70`, local-only). Zero real credentials exist in tracked files.
- **Render Backend (`backend/Dockerfile` & `application.properties`):**
  - Multi-stage `eclipse-temurin:21-jdk` -> `eclipse-temurin:21-jre` build running as non-root `appuser`.
  - Listens on `${PORT:8080}` with `JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70.0 -XX:+UseSerialGC"`.
  - Flyway (`V1__round3_core_schema.sql`, `V2__spring_session.sql`) + Hibernate `ddl-auto=validate` + Spring Session JDBC (`BRIEFREADY_SESSION` `HttpOnly` cookie).
  - `GET /api/health` returns `{"status":"UP","service":"BriefReady API"}`.
- **Vercel Frontend (`frontend/vercel.json` & `frontend/vite.config.js`):**
  - `/api/(.*)` rewrites to `https://briefready-3zpb.onrender.com/api/$1` (same-origin proxy preserves `HttpOnly` session cookies, `XSRF-TOKEN` CSRF headers, and binary PDF/DOCX `Content-Disposition` downloads).
  - `/((?!api/).*)` rewrites to `/index.html` for SPA routing (including `/review/:token`).
- **Automated Verification Executed Locally:**
  - **Backend (`.\mvnw.cmd test`):** `60` tests run, `0` failures, `0` errors, `0` skipped (`BUILD SUCCESS`) against PostgreSQL `18.7` with Flyway `V1`/`V2` and Spring Security/MockMvc tests. (`Round3IntegrationTest` mocks upstream Jira/Linear HTTP transport; `HttpPmProviderClientTest` exercises real SSRF validation.)
  - **Frontend (`npm run lint`, `npm test`, `npm run build`):** ESLint exit `0`; Vitest `2` files / `12` tests passed; Vite `8.4.1` production build succeeded (`1.05s`).

## 2. Unverified Assumptions (Require Live Production Verification)

- Managed PostgreSQL provisioning and connectivity from the Render Web Service.
- Live Google Gemini API quota/latency using production `GEMINI_API_KEY` on Render.
- Live Atlassian Jira Cloud REST v3 and Linear GraphQL API calls with real user credentials.
- End-to-end Vercel -> Render cookie/CSRF/PDF/DOCX behaviour over HTTPS in production.

---

## 3. Exact Render Environment Variables

Configure on the Render Web Service (`briefready-3zpb.onrender.com`):

| Variable | Value / Requirement |
| :--- | :--- |
| `SPRING_DATASOURCE_URL` | Managed PostgreSQL JDBC URL (`jdbc:postgresql://<host>:<port>/<db>?sslmode=require`) |
| `SPRING_DATASOURCE_USERNAME` | Managed PostgreSQL username |
| `SPRING_DATASOURCE_PASSWORD` | Managed PostgreSQL password |
| `GEMINI_API_KEY` | Valid Google Gemini Developer API key (server-side only) |
| `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` | Strong 32-byte Base64 key (or passphrase) for AES-256-GCM Jira/Linear credential encryption |
| `CORS_ALLOWED_ORIGINS` | `https://brief-ready-gray.vercel.app` |
| `SESSION_COOKIE_SECURE` | `true` |
| `SESSION_COOKIE_SAME_SITE` | `lax` |
| `TRUST_FORWARDED_HEADERS` | `true` |
| `FORWARD_HEADERS_STRATEGY` | `framework` |
| `DEMO_ACCOUNT_ENABLED` | `true` (optional: override `DEMO_ACCOUNT_EMAIL` / `DEMO_ACCOUNT_PASSWORD`) |

---

## 4. Exact Vercel Settings

- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **`VITE_API_BASE_URL`:** Leave **unset / empty** so all requests use the same-origin `/api/*` rewrite in `frontend/vercel.json`.
- **Never** add `GEMINI_API_KEY` or `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` to Vercel.

---

## 5. Deployment Blockers

- **P0 (Must fix before deployment):**
  1. Provision a managed PostgreSQL instance and set `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` on Render (`application.properties` defaults to `localhost:5432`).
  2. Set `GEMINI_API_KEY` and `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` on Render.
  3. Set `SESSION_COOKIE_SECURE=true` and `TRUST_FORWARDED_HEADERS=true` on Render.
- **P1 (Must fix before judge testing):**
  - Merge `round3-final-build` into `main` and push to `origin/main` so Render and Vercel deploy the Round 3 build.
  - Run the production smoke-test checklist below.
- **P2 (Can be deferred if documented):**
  - Live external Jira Cloud / Linear tenant testing if no external test workspace credentials are attached during judging (already documented in `README.md`).

---

## 6. Deployment Sequence, Backup & Rollback Plan

1. **Database & Backup:** Provision managed PostgreSQL with automated daily snapshots enabled; take a pre-deploy snapshot before first Round 3 boot.
2. **Deploy Backend:** Configure Render env vars -> merge `round3-final-build` into `main` & push -> wait for Flyway `V1`/`V2` migration and `GET /api/health` HTTP `200`.
3. **Deploy Frontend:** Verify Vercel auto-deploys `main` with `VITE_API_BASE_URL` unset.
4. **Rollback Plan:**
   - **App rollback:** Re-deploy Render/Vercel from Round 2 commit `b2ed337` if a runtime regression occurs.
   - **DB rollback:** Restore the pre-deploy PostgreSQL snapshot (Flyway migrations `V1`/`V2` are additive and idempotent on restart).

---

## 7. Production Smoke-Test Checklist

- [ ] `GET https://briefready-3zpb.onrender.com/api/health` returns `{"status":"UP","service":"BriefReady API"}`
- [ ] `https://brief-ready-gray.vercel.app/` loads with `0` console/network errors
- [ ] **Auth & Demo:** Register account, sign in, reload page (session persists), sign out, click **Try Judge Demo**
- [ ] **Analysis & Versioning:** Run analysis (`"Build a modern website quickly."`), save project, edit & save `v2`, compare `v1` vs `v2`, restore `v1`
- [ ] **Client Review:** Generate share link, open `/review/{token}` in incognito, approve/request changes, answer clarification question, post comment, verify in Developer Review Dashboard, revoke link
- [ ] **Exports & Integrations:** Download `.pdf` and `.docx` files; optionally test Jira/Linear connection and issue export; sign out
