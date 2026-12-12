# BriefReady — Evidence-Grounded Project Requirement Clarification & Collaboration Platform

> **CodeCrafters India 2026 National Hackathon — Round 3: The Final Build**  
> **Team:** SoloCoder | **Participant:** Shaik Wasim Jaffer (Solo Participant)  
> **Repository:** https://github.com/shaikwasimjaffer/BriefReady  
> **Round 2 Public Baseline:** Frontend [`https://brief-ready-gray.vercel.app/`](https://brief-ready-gray.vercel.app/) | Backend [`https://briefready-3zpb.onrender.com`](https://briefready-3zpb.onrender.com) *(Round 3 branch ready for final deployment with managed PostgreSQL)*

---

## 1. Project Overview

**BriefReady** transforms informal, ambiguous, and incomplete client messages into verified, editable 15-section project briefs, prioritised clarification questions, project-type missing-information checklists, and deliverables—while strictly preserving the client's original wording and grounding every confirmed or unclear claim against exact character offsets.

In **Round 3 (The Final Build)**, BriefReady fulfills all three committed product expansions on top of the verified Round 2 engine:
1. **Persistent Multi-Project Workspaces & Versioning:** PostgreSQL + Flyway persistence, Spring Security cookie-based authentication + CSRF protection, a seeded **Judge Demo Sandbox**, full project CRUD, duplicate-version suppression, immutable version snapshots, side-by-side version compare, and non-destructive restore.
2. **Client Collaboration & Approval Workflow:** Cryptographically random 256-bit share links hashed (`SHA-256`) at rest, configurable expiration/revocation/permissions, an unauthenticated client review portal (`/review/{token}`), per-requirement approvals (`Pending Review`, `Approved`, `Changes Requested`, `Rejected`), separate client clarification answers (never mutating verified quotes), chronological developer/client comment threads, and a database-backed Developer Client Review Dashboard.
3. **Professional Document Export & PM Integrations:** Server-side Apache PDFBox multi-page PDF export, editable Apache POI `.docx` export, AES-256-GCM encrypted integration credential storage (`INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`), real **Atlassian Jira Cloud REST v3** and **Linear GraphQL** integrations with connection testing, project/team discovery, selective confirmed-requirement export, and `ExternalIssueMapping` duplicate prevention.

---

## 2. Problem Statement

Freelancers, independent developers, and small agencies routinely receive vague project requests over chat or email that omit critical architectural, scope, content ownership, timeline, and acceptance decisions. Feeding unstructured messages directly into generative AI often produces confident-looking specifications that hallucinate unapproved scope. BriefReady enforces a **deterministic Source Integrity Gate** between AI extraction and client/PM handoff, tracks every revision immutably, gathers formal client approvals without forcing client registration, and syncs confirmed requirements safely to Word/PDF and issue trackers.

---

## 3. Complete Feature Set

### Preserved Round 2 Foundation (All 28 Capabilities Intact)
- Unmodified client request capture (`<= 10,000` characters) preserving exact UTF-16 character offsets.
- Project category selection (`AUTO_DETECT`, `WEBSITE_WEB_APP`, `MOBILE_APP`, `API_BACKEND_SERVICE`) with mobile-website vs. native-app disambiguation (`UX-01`).
- Confirmed / Unclear / Missing classification isolating business context from functional scope.
- Deterministic **Source Integrity Gate** (`VERIFIED`, `POSITION_CORRECTED`, `UNVERIFIED`, `NOT_APPLICABLE`) with bounded quote repair.
- Vague-expression detection and context-aware Web / Mobile / API missing-information checklists.
- Five-impact-dimension question prioritisation (`HIGH`, `MEDIUM`, `LOW`) with semantic deduplication (`<= 8` items) and quick-timeline calibration.
- Synchronised 15-section editable brief + inline deliverables checklist with `Outdated`/`Refresh` non-destructive sync guards and immutable `Original Server Quote` preservation.
- Five Markdown clipboard copy actions (`Project Brief`, `Requirements`, `Questions`, `Deliverables`, `Full Analysis`).

### Round 3 Improvements Delivered
- **Cookie-Backed Session Auth & Judge Demo Sandbox:** Registration, sign-in, sign-out, `/api/auth/me` session persistence via PostgreSQL-backed Spring Session JDBC (`BRIEFREADY_SESSION` `HttpOnly` cookie + `XSRF-TOKEN` SPA CSRF), BCrypt password hashing, login rate limiting, and one-click **"Try Judge Demo"** sandbox with optional **"Reset Demo Workspace"**.
- **Multi-Project Workspaces & Immutable Versions:** Search/filter project dashboard, save new projects or incremental versions, canonical SHA-256 `content_hash` duplicate-save suppression, diff comparisons between any two versions, and non-destructive restore as a new current version.
- **Unauthenticated Client Review Portal (`/review/{token}`):** Token-scoped client access with `Referrer-Policy: no-referrer` and `Cache-Control: no-store`, requirement approval actions, separate clarification answers, chronological discussion thread, and developer review dashboard metrics & revocation.
- **PDF, DOCX, Jira Cloud & Linear Exports:** Downloadable `BriefReady_<Project>_v<N>.pdf` and `.docx` handoffs plus encrypted Jira Cloud / Linear token management, target project/team fetch, and idempotent issue creation.

---

## 4. Architecture & Data Flow

```text
Browser (React 19 SPA / Same-Origin /api Proxy via Vite & Vercel)
   │
   ├── GET/POST /api/analysis, /api/requirements/verify ──▶ Spring AI 2.0 (Gemini) ─▶ SourceIntegrityGate ─▶ BriefAssembly
   ├── /api/auth/* (Cookie BRIEFREADY_SESSION + XSRF-TOKEN) ─▶ Spring Security ─▶ PostgreSQL (users, SPRING_SESSION)
   ├── /api/projects/** (CRUD, v1..vN, Compare, Restore)    ─▶ Spring Data JPA ─▶ PostgreSQL JSONB + Flyway
   ├── /api/reviews/** & /api/public/reviews/{token}       ─▶ Hashed Token Review Portal (Approvals, Answers, Comments)
   ├── /api/projects/*/export/{pdf,docx}                   ─▶ Apache PDFBox 3.0.4 & Apache POI XWPF 5.4.0
   └── /api/integrations/**                                ─▶ AES-256-GCM Vault ─▶ Jira Cloud REST v3 / Linear GraphQL
```

See visual architecture diagram: [`docs/diagrams/round3_architecture.png`](docs/diagrams/round3_architecture.png).

---

## 5. Technology Stack

| Layer | Technology & Version | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | React `19.3.1`, Vite `8.4.1`, Tailwind CSS `4.3.5`, Lucide React `1.87.0` | Multi-project dashboard, version drawer, `/review/:token` portal, export/PM modal, Round 2 review workspace |
| **Backend API** | Java `21`, Spring Boot `4.2.0`, Spring Web MVC, Validation, Spring Security | REST controllers, cookie/CSRF security, bounded `AnalysisTrafficGuard`, `ClientIpResolver` |
| **Persistence** | PostgreSQL `16+`, Spring Data JPA (Hibernate `7.4`), Flyway, Spring Session JDBC | Relational schema (`V1` & `V2` migrations), immutable `JSONB` version snapshots, HTTP sessions |
| **AI Pipeline** | Spring AI `2.0.0` (`spring-ai-starter-model-google-genai`), Google Gemini (`gemini-3.5-flash-lite`) | Structured JSON extraction (`45s` bounded timeout, JSON prompt isolation, secret redaction) |
| **Exports & PM** | Apache PDFBox `3.0.4`, Apache POI `5.4.0`, AES-256-GCM, JDK `HttpClient` | Server PDF/DOCX document generation, encrypted credential storage, Jira Cloud REST & Linear GraphQL |
| **Testing** | JUnit 5, Spring MockMvc/Security Test, Mockito, PostgreSQL integration suite, Vitest `5.1.2`, Testing Library, Playwright | End-to-end backend, security, migration, React UI, and responsive browser QA |

---

## 6. REST API Endpoints

### Public Analysis & Health
| Method & Path | Auth | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Returns `{"status":"UP","service":"BriefReady API"}` |
| `POST /api/analysis` | Public | Stateless AI extraction + Source Integrity Gate + Brief Assembly (`<= 10,000` chars) |
| `POST /api/requirements/verify` | Public | Deterministic UTF-16 quotation offset & status verification |

### Authentication & Judge Demo
| Method & Path | Auth | Description |
| :--- | :--- | :--- |
| `GET /api/auth/csrf`, `/api/auth/me`, `/api/auth/demo-config` | Public | Prime CSRF cookie, inspect active session user, read demo availability |
| `POST /api/auth/register`, `/api/auth/login`, `/api/auth/demo-login`, `/api/auth/logout` | Public / Cookie | Cookie-session registration, login, one-click demo login, logout |
| `POST /api/auth/demo-reset` | Demo Session | Resets sandbox demo projects without affecting other accounts |

### Multi-Project Workspaces & Versioning *(Authenticated Owner Only)*
| Method & Path | Description |
| :--- | :--- |
| `GET /api/projects`, `POST /api/projects` | List owned projects with review metrics; create project + `v1` |
| `GET /api/projects/{id}`, `PATCH /api/projects/{id}`, `DELETE /api/projects/{id}` | Load project + current version, update metadata, delete project |
| `POST /api/projects/{id}/versions` | Save immutable `vN+1` (skips duplicate version if `content_hash` matches) |
| `GET /api/projects/{id}/versions/{v}`, `POST .../restore`, `GET .../compare?left=1&right=2` | Inspect snapshot, restore older version as new version, diff two versions |

### Client Collaboration & Public Review Links
| Method & Path | Auth | Description |
| :--- | :--- | :--- |
| `GET /api/reviews/dashboard`, `GET /api/reviews/projects/{id}`, `POST /api/reviews/projects/{id}` | Session | Developer dashboard metrics, project review links, mint 256-bit hashed link |
| `GET /api/reviews/{reviewId}`, `POST .../revoke`, `POST .../comments` | Session | Inspect review feedback, revoke share link, post developer reply |
| `GET /api/public/reviews/{token}` | Token | Client snapshot (`Referrer-Policy: no-referrer`, `Cache-Control: no-store`) |
| `POST /api/public/reviews/{token}/decisions`, `.../answers`, `.../comments` | Token | Client approve/request changes/reject, answer questions separately, post comment |

### Document Exports & External Issue Integrations *(Authenticated Owner Only)*
| Method & Path | Description |
| :--- | :--- |
| `GET /api/projects/{id}/export/pdf?version=N`, `.../export/docx?version=N` | Binary PDFBox / Apache POI XWPF downloads (`Content-Disposition: attachment`) |
| `GET/POST /api/integrations`, `DELETE /api/integrations/{connId}` | Manage AES-256-GCM encrypted Jira Cloud / Linear connections (`secretHint` only) |
| `POST /api/integrations/{connId}/test`, `GET /api/integrations/{connId}/targets` | Test upstream connectivity and fetch Jira Projects or Linear Teams |
| `GET /api/projects/{id}/integrations/mappings`, `POST .../export` | View exported issue links; push confirmed/verified requirements idempotently |

---

## 7. Environment Variables

See `.env.example`, `backend/.env.example`, and `frontend/.env.example`:
- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
- `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-3.5-flash-lite`), `AI_TIMEOUT_SECONDS` (`45`)
- `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` (32-byte Base64 or passphrase; **required** for storing Jira/Linear credentials)
- `DEMO_ACCOUNT_ENABLED` (`true`), `DEMO_ACCOUNT_EMAIL`, `DEMO_ACCOUNT_PASSWORD`, `DEMO_ACCOUNT_NAME`
- `CORS_ALLOWED_ORIGINS`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAME_SITE`, `TRUST_FORWARDED_HEADERS`
- `VITE_API_BASE_URL` *(leave empty in dev/Vercel to route via same-origin `/api` proxy for seamless `HttpOnly` cookie sessions)*

---

## 8. Local Development Setup

### Prerequisites
- Java 21+, Node.js 20+, Docker Desktop (or PostgreSQL 16+)

### 1. Start PostgreSQL
```bash
docker compose up -d postgres
```

### 2. Run Spring Boot Backend
```bash
cd backend
# Configure GEMINI_API_KEY, INTEGRATION_CREDENTIAL_ENCRYPTION_KEY, SPRING_DATASOURCE_*
./mvnw spring-boot:run
```
Flyway automatically runs `V1__round3_core_schema.sql` and `V2__spring_session.sql`, validates Hibernate mappings, and seeds the Judge Demo sandbox when `DEMO_ACCOUNT_ENABLED=true`.

### 3. Run React Frontend
```bash
cd frontend
npm ci
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` directly to `http://localhost:8080`.

---

## 9. Production Deployment Architecture (Vercel + Render + PostgreSQL)

1. **PostgreSQL:** Managed PostgreSQL database (Render PostgreSQL / Neon / Supabase Postgres) wired via `SPRING_DATASOURCE_*` env vars on Render.
2. **Backend (`backend/Dockerfile`):** Deployed on Render Web Service with `GEMINI_API_KEY`, `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`, `CORS_ALLOWED_ORIGINS=https://brief-ready-gray.vercel.app`, `TRUST_FORWARDED_HEADERS=true`, `SESSION_COOKIE_SECURE=true`, and `SESSION_COOKIE_SAME_SITE=lax`.
3. **Frontend (`frontend/vercel.json`):** Static Vite SPA deployed on Vercel with `/api/(.*)` rewrite proxying directly to `https://briefready-3zpb.onrender.com/api/$1` so `BRIEFREADY_SESSION` cookies operate cleanly in same-origin mode without third-party cookie restrictions.

---

## 10. Verification & Security Model

- **Backend Automated Tests (`./mvnw.cmd test`):** Executed against live PostgreSQL (`briefready_test`) covering Flyway migrations, Spring Security + CSRF, Judge Demo seeding/reset, cross-user ownership isolation (`404`), version deduplication/compare/restore, 256-bit client review token hashing & revocation, PDFBox/POI binary validation, AES-256-GCM encryption + Jira/Linear duplicate export prevention (upstream provider HTTP mocked cleanly in `Round3IntegrationTest`; live SSRF checks in `HttpPmProviderClientTest`), `AnalysisTrafficGuard` bounded IP eviction, and `QuestionPrioritisationService` priority rules.
- **Frontend Checks (`npm run lint`, `npm test`, `npm run build`):** ESLint zero errors/warnings, Vitest unit/UI tests across Round 2 & Round 3 flows, and production Vite bundle.
- **Playwright Live E2E & Responsive Checks:** Verified cleanly across `1440x900`, `1366x768`, `768x1024`, `390x844`, and `360x800` with `0` horizontal overflow, `0` console/page errors, clean cookie reload persistence, unauthenticated incognito client review submission + revocation, and valid `.pdf` & `.docx` binary downloads.
- **Verification Scope Disclosure:** External Jira Cloud, Linear API, and live Gemini quota calls require valid external credentials/network access in the target runtime environment; test suites mock AI/tracker HTTP transport while exercising real serialization, crypto, SSRF validation, PostgreSQL constraints, and PDF/DOCX rendering.
