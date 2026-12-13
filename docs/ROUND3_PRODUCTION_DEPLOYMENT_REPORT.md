# BriefReady Round 3 — Production Deployment Report (Simplified Database-Free Architecture)

- **Report Date:** 13 December 2026
- **Working Branch:** `round3-final-build` *(simplified locally on top of `f846df9`; awaiting final review/commit before push and deploy)*
- **Round 2 Baseline (`main` & `origin/main`):** `b2ed33795c201ebeab72213e2513fcc0ec2b056e` *(preserved untouched)*
- **Target Render Service:** `https://briefready-3zpb.onrender.com`
- **Target Vercel Project:** `https://brief-ready-gray.vercel.app/`
- **Final Status:** `DEPLOYMENT BLOCKED` *(database blocker removed; code changes and local verification complete; production Render/Vercel dashboards await update & live smoke test)*

---

## 1. PostgreSQL Removal Summary

All PostgreSQL, Flyway, Spring Data JPA, Hibernate, and Spring Session JDBC dependencies have been removed so BriefReady starts standalone on Render without any database:

- **Removed Dependencies (`backend/pom.xml`):** Removed `spring-boot-starter-data-jpa`, `spring-boot-starter-flyway`, `spring-boot-starter-session-jdbc`, `flyway-database-postgresql`, `postgresql`, and `spring-boot-starter-data-jpa-test`.
- **Removed Migrations & DB Config:** Deleted `backend/src/main/resources/db/migration/V1__round3_core_schema.sql` and `V2__spring_session.sql`; removed `spring.datasource.*`, `spring.jpa.*`, `spring.flyway.*`, and `spring.session.*` JDBC properties from `backend/src/main/resources/application.properties`, `backend/src/test/resources/application.properties`, `docker-compose.yml`, `.env.example`, `backend/.env.example`, and `README.md`.
- **Replaced Entities & JPA Repositories:** Removed `@Entity`, `@Table`, `@Id`, `@Column`, `@PrePersist`, `@PreUpdate`, `@ColumnTransformer`, and `@Transactional` annotations; replaced JPA repository interfaces with thread-safe, capacity-bounded [`InMemoryBriefReadyStore.java`](../backend/src/main/java/com/briefready/backend/repository/InMemoryBriefReadyStore.java) delegating through the 9 repository facades.

---

## 2. New Storage Architecture & Data Persistence Boundaries

### What Survives Browser Refreshes
- **Browser-Side Workspaces & Versioning (`frontend/src/utils/projectIndexedDb.js` + `frontend/src/api/workspaceClient.js`):** Saved projects, metadata, and immutable version snapshots (`v1..vN`, duplicate-save `contentHash` checks, compare, restore) are stored locally in the browser's **IndexedDB** (`briefready_workspaces_v1`, scoped per user profile). Workspaces survive browser refreshes inside that browser profile and automatically sync back to backend memory via `PUT /api/projects/{projectId}/sync` if exports/reviews are invoked after a backend restart.
- *Scope Limitation:* IndexedDB is isolated to the current browser profile and does **not** synchronize projects across different devices or browsers.

### What Is Ephemeral (Lost on Backend Restart / Redeploy)
- **Authentication & Sessions:** Standard Spring Security in-memory servlet `HttpSession` (`BRIEFREADY_SESSION` `HttpOnly` cookie + `XSRF-TOKEN` SPA CSRF) and in-memory user map. Dynamically registered user accounts persist only for the running backend process lifetime. The **Judge Demo** account (`DEMO_ACCOUNT_ENABLED=true`) and showcase projects automatically re-seed on every backend startup via `DemoWorkspaceSeeder`.
- **Client Collaboration & Approvals:** Review links (`SHA-256` token hashes only—never raw tokens), expirations, revocations, requirement approvals, clarification answers, and comments reside in `InMemoryBriefReadyStore` (capped at `500` reviews / `5,000` approvals, answers, comments, with `24h`-post-expiry pruning). Active links work across separate browser sessions while the backend runs, and reset if the backend restarts.
- **PM Integrations & Mappings:** AES-256-GCM encrypted Jira Cloud / Linear credentials (`INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`) and duplicate-prevention issue mappings reside in bounded in-memory maps (`200` connections / `2,000` mappings) and reset on backend restart. Raw secrets are never stored in browser storage or returned to JavaScript.

---

## 3. Local Verification Results (Database-Free Build)

Verified locally on **13 December 2026** with **zero PostgreSQL running**:

| Suite / Check | Result | Verification Details |
| :--- | :--- | :--- |
| **Backend Build & Tests (`.\mvnw.cmd package`)** | **60 passed**, 0 failures, 0 skipped (`BUILD SUCCESS`) | Built `backend-0.0.1-SNAPSHOT.jar` in `18.3s`; `BackendApplicationTests` + `Round3IntegrationTest` passed against in-memory auth, CSRF, ownership checks, review link hashing/revocation, PDFBox PDF, POI DOCX, AES-256-GCM crypto, and mocked `PmProviderClient`; `HttpPmProviderClientTest` ran real SSRF checks |
| **Backend Startup Without DB (`java -jar`)** | **UP** (`GET /api/health` -> `{"service":"BriefReady API","status":"UP"}`) | Started cleanly without PostgreSQL/Flyway |
| **Frontend Lint / Unit Tests / Build** | **Clean Pass** | `eslint .` exit `0`; `vitest run` `2` files / `12` tests passed; `vite build` clean (`11.07s`) |
| **Playwright Full-Stack E2E (Local JAR + Vite)** | **Pass (`0` console/page/request errors)** | Verified home page & visible Judge Demo credentials, Fill Credentials login, session reload persistence (`localStorage`/`sessionStorage` empty), IndexedDB workspace persistence across reload, version compare/restore/duplicate prevention, separate-browser client approval/answers/comment/revocation, valid `.pdf` (`4,301` bytes) & `.docx` (`4,145` bytes) downloads, logout (`401` on protected endpoints), and `0px` horizontal overflow across `1440x900`, `1366x768`, `768x1024`, `390x844`, `360x800` |
| **Jira Cloud & Linear Live Tenants** | **NOT LIVE-VERIFIED** | Upstream provider HTTP was mocked in automated tests; SSRF validation is live-verified |

---

## 4. Remaining Deployment Steps & Rollback Instructions

- **Remaining Blockers (`P0`):** Commit & push the simplified `round3-final-build` changes to `origin/round3-final-build`, then update the existing Render (`briefready-3zpb`, branch `round3-final-build`, `GEMINI_API_KEY`, `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`, `CORS_ALLOWED_ORIGINS=https://brief-ready-gray.vercel.app`, `SESSION_COOKIE_SECURE=true`, `TRUST_FORWARDED_HEADERS=true`) and Vercel (`brief-ready-gray`, branch `round3-final-build`, `Root Directory: frontend`, `VITE_API_BASE_URL` unset) deployments via your hosting dashboards and run production smoke tests. *(Render Free Postgres is no longer required.)*
- **Rollback Plan:** Preserve GitHub `main` at `b2ed337`. To revert production if needed, re-promote the previous `b2ed337` deployment in Vercel and Render (`main` branch). Zero database rollback steps exist.
