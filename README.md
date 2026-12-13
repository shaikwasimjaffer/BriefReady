# BriefReady

BriefReady transforms informal client requests into structured, evidence-verified project requirements, identifies missing information, prioritises clarification questions, and prepares professional project briefs.

Freelancers, independent developers, and small software teams often receive project requests that are ambiguous, incomplete, or full of subjective phrases such as "modern", "fast", or "mobile-friendly". BriefReady preserves the client's exact original message, extracts candidate requirements with Google Gemini, deterministically verifies supporting quotations against character offsets, surfaces gaps and prioritised client questions, and maintains a synchronised 15-section brief and deliverables checklist.

Because AI extraction is probabilistic, BriefReady keeps **human review mandatory**—classifications (`CONFIRMED`, `UNCLEAR`, `MISSING`), quotation badges, and brief sections remain editable and transparent before client sharing or issue export.

- **Public GitHub Repository:** https://github.com/shaikwasimjaffer/BriefReady
- **Maintained Round 3 Branch:** `round3-final-build`
- **Public Production URLs:** Frontend `https://brief-ready-gray.vercel.app/` (Vercel) | Backend `https://briefready-3zpb.onrender.com` (Render)

---

## Core Features & Round 3 Improvements

### Core Requirements Analysis

- **Client Request Input & Category Selection:** Accepts raw client messages (up to `10,000` characters) verbatim with `Auto-detect` or explicit selection across `WEBSITE_WEB_APP`, `MOBILE_APP`, and `API_BACKEND_SERVICE`.
- **Gemini Extraction & Deterministic Source Integrity Gate:** Extracts requirements with structured outputs (`SpringAiGeminiExtractor`), includes malformed-JSON sanitization and one strict-JSON retry, then deterministically computes UTF-16 `[start..end)` character offsets (`SourceIntegrityGateService`) so every verified claim links directly to exact source text.
- **Evidence Classification & Continuation Refinement:** Classifies items as `CONFIRMED`, `UNCLEAR`, or `MISSING`, tracks vague expressions, and supports follow-up refinements directly from the workspace.
- **Context-Aware Information Gaps & Prioritised Questions:** Checks canonical missing decisions by project type and ranks clarification questions (`HIGH`, `MEDIUM`, `LOW`) by delivery impact.
- **Editable 15-Section Brief, Deliverables & Markdown Clipboard:** Keeps human edits separate from derived updates, flags stale sections (`Outdated` / `Refresh`), tracks deliverables, and copies formatted Markdown snippets.

### Round 3 Improvement 1: Persistent Multi-Project Workspaces

- **Multi-Project Library:** Create, open, edit metadata, rename (with inline validation), filter, and delete multiple project workspaces (`ProjectsDashboard`).
- **Browser-Side IndexedDB Persistence:** Projects and version snapshots persist across browser refreshes and backend restarts inside the user's browser profile (`briefready_workspaces_v1` IndexedDB store), automatically re-syncing to backend memory on demand (`PUT /api/projects/{projectId}/sync`). *Note: IndexedDB data lives only inside the local browser profile and does not automatically synchronize across devices or separate browsers.*
- **Immutable Versioning, Compare & Non-Destructive Restore:** Computes `SHA-256` payload hashes (`PayloadSerializationService`), suppresses identical duplicate saves, compares two snapshots side-by-side, and restores older snapshots as new incremented versions without overwriting history.

### Round 3 Improvement 2: Client Collaboration and Approval Workflow

- **Hashed Secret Review Links:** Generates 256-bit `SecureRandom` tokens while storing only their `SHA-256` hash on the server (`ClientCollaborationService`), with configurable expiration (1–365 days), manual revocation, and granular permissions.
- **Unauthenticated Client Review Portal (`/review/:token`):** Clients review a locked snapshot without creating an account, record `APPROVED`, `CHANGES_REQUESTED`, or `REJECTED` decisions per requirement, answer clarification questions (stored separately without mutating original source quotes), and post discussion comments.
- **Developer Review Dashboard:** Aggregates open links, decision counts, client answers, and comment threads across owned projects.
- **In-Memory Volatility Notice:** Review links, approval decisions, clarification answers, and comments are stored in bounded backend memory (`InMemoryBriefReadyStore`) and are cleared when the backend process restarts or redeploys.

### Round 3 Improvement 3: Professional PDF/DOCX Export and PM Integrations

- **PDF & Word Export:** Generates downloadable `.pdf` specifications via Apache PDFBox (`3.0.4`) and editable `.docx` documents via Apache POI (`5.4.0`), preserving `To be confirmed.` markers and evidence statuses.
- **Jira Cloud & Linear Integrations:** Stores user-supplied personal API tokens in backend memory encrypted with `AES-256-GCM` (`IntegrationCryptoService`), enforces HTTPS and private/loopback SSRF blocking (`HttpPmProviderClient`), tests connections, discovers Jira projects or Linear teams, and prevents duplicate external issue creation.
- **Export Eligibility & Test Scope:** Only `CONFIRMED` requirements whose source evidence is verified, position-corrected, or explicitly marked human-reviewed are eligible for issue creation (`IntegrationService`). Automated Jira/Linear test suites use mocks/wire-level checks; live issue creation against external cloud tenants requires valid user-supplied credentials and is not verified automatically in CI.

---

## Technology Stack

Verified directly from [`frontend/package.json`](frontend/package.json) and [`backend/pom.xml`](backend/pom.xml):

| Layer | Technology | Version | Purpose in BriefReady |
| :--- | :--- | :--- | :--- |
| Frontend UI | React + React DOM | `19.3.1` | Single-page conversational workspace, review portal, modals |
| Build & Dev Server | Vite + `@vitejs/plugin-react` | `8.4.0` / `6.3.0` | Bundling, TypeScript-free JSX compilation, `/api` dev proxy |
| Styling & Icons | Tailwind CSS + Lucide React | `4.3.5` / `1.87.0` | Monochrome editorial UI tokens (`index.css`) and icons |
| Browser Storage | Web IndexedDB API | Browser native | Persistent client-side storage for projects and versions |
| Backend Runtime | Java + Spring Boot | Java `21` / Boot `4.2.0` | Embedded Tomcat REST API, validation, exception handling |
| Security | Spring Security (`BCrypt`, CSRF) | Boot `4.2.0` managed | In-memory cookie sessions (`BRIEFREADY_SESSION`) & `X-XSRF-TOKEN` |
| AI Integration | Spring AI (`spring-ai-starter-model-google-genai`) | `2.0.0` | Structured Gemini extraction (`gemini-3.5-flash-lite` default) |
| Document Exports | Apache PDFBox + Apache POI (`poi-ooxml`) | `3.0.4` / `5.4.0` | Multi-page PDF and structured `.docx` specification export |
| External PM Client | `java.net.http.HttpClient` + Jackson | JDK `21` | Jira Cloud REST API v3 and Linear GraphQL API calls |
| Testing | Maven Surefire + JUnit + Vitest + ESLint | Vitest `5.1.2` / ESLint `10.15.0` | Backend unit/MockMvc suites and frontend lint/unit tests |

---

## Repository Structure

```text
BriefReady/
├── backend/
│   ├── .mvn/                         # Maven Wrapper binaries & properties
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/briefready/backend/
│   │   │   │   ├── config/           # SecurityConfig, CORS config
│   │   │   │   ├── controller/       # Health, Analysis, Auth, Projects, Reviews, Export, Integrations
│   │   │   │   ├── domain/           # Core requirement, classification, brief & deliverable records
│   │   │   │   ├── dto/              # Request/response records & Jakarta validation rules
│   │   │   │   ├── entity/           # In-memory domain entities
│   │   │   │   ├── exception/        # AiAnalysisException & GlobalExceptionHandler
│   │   │   │   ├── repository/       # Bounded InMemoryBriefReadyStore & repository adapters
│   │   │   │   ├── security/         # Principal, UserDetailsService & ClientIpResolver
│   │   │   │   └── service/          # Gemini extractor, Source Integrity Gate, Exports, PM clients
│   │   │   └── resources/
│   │   │       └── application.properties
│   │   └── test/                     # JUnit, MockMvc, Security, Export & PM unit/integration tests
│   ├── .env.example                  # Documented backend environment variables (no secrets)
│   ├── Dockerfile                    # Multi-stage Eclipse Temurin 21 build + JRE runtime image
│   ├── mvnw / mvnw.cmd               # Maven Wrapper scripts (global Maven not required)
│   └── pom.xml                       # Backend dependencies & Java 21 configuration
├── frontend/
│   ├── src/
│   │   ├── api/                      # fetch wrappers, CSRF token handling, 404 IndexedDB resync
│   │   ├── components/               # Workspace, Sidebar, Inspector, Projects, Reviews, Export modals
│   │   ├── test/                     # Vitest setup
│   │   ├── utils/                    # projectIndexedDb.js, stateSync.js, formatters.js, clipboard.js
│   │   ├── App.jsx                   # Application shell & workflow orchestration
│   │   └── index.css                 # Strict monochrome design tokens
│   ├── .env.example                  # Frontend proxy/URL example variables
│   ├── package.json                  # Scripts and dependency manifest
│   ├── package-lock.json             # Locked dependency graph (`npm ci` supported)
│   ├── vercel.json                   # Vercel `/api/*` rewrite & SPA routing fallback
│   └── vite.config.js                # Local `/api` proxy to `http://localhost:8080`
├── docs/                             # Architecture, API, Testing, Deployment, Security & QA docs
├── .env.example                      # Combined local reference environment file
├── docker-compose.yml                # Optional containerized backend definition
├── CONTRIBUTING.md                   # Development & pull-request guidelines
└── README.md
```

---

## Quickstart: Clone and Run Locally

### 1. Prerequisites

| Tool | Required Version | Install Reference | Notes |
| :--- | :--- | :--- | :--- |
| Git | Any modern 2.x | https://git-scm.com/downloads | Used to clone and switch branches |
| Java JDK | **Java 21** | https://adoptium.net/temurin/releases/?version=21 | Required by Spring Boot backend |
| Node.js & npm | **Node.js 20+** (includes `npm`) | https://nodejs.org/ | Required to install and serve frontend |
| Google Gemini API Key | AI Studio key | https://aistudio.google.com/apikey | Needed for live `/api/analysis` AI extraction |

- **No global Maven required:** Use the included `./mvnw` (macOS/Linux) or `.\mvnw.cmd` (Windows).
- **No PostgreSQL or Docker required:** BriefReady runs standalone without any external database.

### 2. Clone the Repository & Select Branch

```bash
git clone https://github.com/shaikwasimjaffer/BriefReady.git
cd BriefReady
git switch round3-final-build
git pull origin round3-final-build
```

- `git switch round3-final-build` checks out the maintained Round 3 codebase (`main` preserves the Round 2 baseline).

### 3. Configure and Start the Backend (Terminal 1)

Spring Boot reads environment variables from your shell or IDE environment (it does **not** automatically parse `.env` files).

**Windows (PowerShell):**

```powershell
cd backend
$env:GEMINI_API_KEY="your-google-gemini-api-key"
$env:INTEGRATION_CREDENTIAL_ENCRYPTION_KEY="dev-local-placeholder-key-change-me"
.\mvnw.cmd test
.\mvnw.cmd spring-boot:run
```

**macOS / Linux (bash / zsh):**

```bash
cd backend
chmod +x mvnw
export GEMINI_API_KEY="your-google-gemini-api-key"
export INTEGRATION_CREDENTIAL_ENCRYPTION_KEY="dev-local-placeholder-key-change-me"
./mvnw test
./mvnw spring-boot:run
```

Wait until logs show `Tomcat started on port 8080`, then verify the health endpoint:

```bash
curl http://localhost:8080/api/health
```

Expected response:

```json
{"service":"BriefReady API","status":"UP"}
```

### 4. Install and Start the Frontend (Terminal 2)

Open a **second terminal** from the repository root (`BriefReady/`):

```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173` in your browser. Vite automatically forwards `/api/*` requests to `http://localhost:8080` (`VITE_API_PROXY_TARGET` in `frontend/vite.config.js`), so no source edits are needed to connect frontend and backend.

### 5. First-Run Local Verification

1. On `http://localhost:5173`, click **Load sample request** then **Analyze Request** to verify live Gemini extraction and deterministic source verification.
2. Click **Try Judge Demo** to open the judge credentials dialog. Copy or fill the displayed email and password, then explicitly choose **Sign In** to access the sample projects. You can also create a new account to explore **My Projects**, save a workspace into IndexedDB, create a public review link under **Share Review**, and download a **PDF** or **DOCX** file via **Export / PM**.

---

## Backend Environment Variables

Verified against [`backend/src/main/resources/application.properties`](backend/src/main/resources/application.properties). See [`backend/.env.example`](backend/.env.example) for a clean template.

| Variable | Required? | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | Optional | `8080` | HTTP server listen port (set automatically by Render) |
| `GEMINI_API_KEY` | **Required for AI Analysis** | `UNSET` | Server-side Google Gemini API key (`503` returned if unset) |
| `GEMINI_MODEL` | Optional | `gemini-3.5-flash-lite` | Target Gemini model via Spring AI |
| `GEMINI_MAX_TOKENS` | Optional | `8192` | Maximum output token budget per extraction |
| `AI_TIMEOUT_SECONDS` | Optional | `45` | Hard server-side Gemini timeout in seconds |
| `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` | **Required for PM Vault** | Empty | Base64 32-byte key or passphrase for `AES-256-GCM` Jira/Linear secrets |
| `CORS_ALLOWED_ORIGINS` | Optional locally / **Required in prod** | `http://localhost:5173,http://localhost:4173` | Comma-separated permitted CORS origins |
| `SESSION_COOKIE_SECURE` | Optional (`true` in HTTPS prod) | `false` | Sets `Secure` attribute on `BRIEFREADY_SESSION` cookie |
| `SESSION_COOKIE_SAME_SITE` | Optional | `lax` | Cookie `SameSite` policy |
| `SESSION_TIMEOUT` | Optional | `7d` | In-memory HTTP session expiration |
| `TRUST_FORWARDED_HEADERS` | Optional (`true` on Render) | `false` | Controls whether `ClientIpResolver` trusts `X-Forwarded-For` / `X-Real-IP` |
| `FORWARD_HEADERS_STRATEGY` | Optional | `framework` | Spring Boot forwarded-header handling strategy |
| `ANALYSIS_RATE_LIMIT_PER_MINUTE` | Optional | `20` | Max `/api/analysis` calls per client IP per minute |
| `ANALYSIS_MAX_CONCURRENT_REQUESTS` | Optional | `4` | Max simultaneous Gemini extractions |
| `LOGIN_RATE_LIMIT_PER_MINUTE` | Optional | `15` | Auth endpoint IP rate limit per minute |
| `DEMO_ACCOUNT_ENABLED` | Optional | `true` | Enables/disables the public Judge Demo sandbox |
| `DEMO_ACCOUNT_EMAIL` / `DEMO_ACCOUNT_PASSWORD` / `DEMO_ACCOUNT_NAME` | Optional | `judge.demo@briefready.app` / `BriefReadyDemo!2026` / `Judge Demo Reviewer` | Public sandbox credentials seeded on startup |

*Frontend variables (`frontend/.env.example`):* `VITE_API_BASE_URL` should remain empty when using Vite dev proxy or Vercel `/api/*` rewrites so `HttpOnly` session cookies remain first-party; `VITE_API_PROXY_TARGET` defaults to `http://localhost:8080`. Never place `GEMINI_API_KEY` in any `VITE_*` variable.

---

## Gemini, Jira Cloud & Linear Setup Notes

- **Google Gemini:** Create an API key in Google AI Studio and export `GEMINI_API_KEY` before starting Spring Boot. All prompts wrap user input inside JSON (`"untrustedClientRequest"`) with strict secret redaction in logs (`SpringAiGeminiExtractor`). If `GEMINI_API_KEY` is missing, `/api/analysis` returns `503 Service Unavailable`.
- **Jira Cloud (Personal API Token):** Requires an Atlassian Cloud site URL (`https://your-domain.atlassian.net`), Atlassian account email, and API token. URL validation enforces `https://` and blocks localhost/loopback/private network targets against SSRF (`HttpPmProviderClient`).
- **Linear (Personal API Key):** Uses `https://api.linear.app/graphql` with a Linear API key (`Authorization` header). Connection secrets are encrypted with `AES-256-GCM` in backend memory and never stored in browser storage or returned in clear text after creation (`secretHint` shows only last 4 characters).

---

## Data Storage Model & Architectural Limitations

BriefReady intentionally operates **without PostgreSQL or any external database** so the backend can deploy standalone on Render. Understand exactly where each type of data lives:

| Data Category | Storage Mechanism | Survives Browser Refresh? | Survives Backend Restart? |
| :--- | :--- | :--- | :--- |
| Saved projects (`project`, metadata) | Browser **IndexedDB** (`briefready_workspaces_v1`) + Backend RAM cache | **Yes** | **Yes** (within same browser profile; auto-resyncs via `PUT /api/projects/{id}/sync`) |
| Immutable versions (`v1..vN`, payloads) | Browser **IndexedDB** + Backend RAM cache | **Yes** | **Yes** (within same browser profile) |
| Client review links, approvals, Q&A, comments | Backend **InMemoryBriefReadyStore** (bounded maps, max `500` reviews) | Yes, while server stays up | **No** (lost on backend restart or Render redeploy) |
| Encrypted Jira/Linear credentials & issue mappings | Backend **InMemoryBriefReadyStore** (`AES-256-GCM`) | Yes, while server stays up | **No** (lost on backend restart/redeploy) |
| Registered user accounts & HTTP sessions | Backend Spring Security in-memory store & `HttpSession` | Yes, while server stays up | **No** (`Judge Demo` re-seeds on every startup; custom accounts clear on restart) |

IndexedDB workspaces are isolated to a single browser profile on one device and do **not** synchronize across browsers or devices.

---

## Documentation Navigation

| Document | Purpose |
| :--- | :--- |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | System boundaries, storage flows, and Mermaid lifecycle diagrams |
| [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) | Complete REST API endpoints, schemas, auth/CSRF rules, and error payloads |
| [`docs/TESTING.md`](docs/TESTING.md) | Running backend, frontend, build, and Playwright tests + test scope honesty |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Render backend & Vercel frontend configuration, proxy behavior, rollback |
| [`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md) | Symptom-based diagnostics and fixes for setup, AI, browser, and hosting issues |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Auth, CSRF, hashed tokens, `AES-256-GCM`, SSRF defense, rate limits & secret hygiene |
| [`CONTRIBUTING.md`](CONTRIBUTING.md) | Branch workflow, coding standards, lint/test checks, and submission checklist |
| [`docs/FINAL_FEATURE_COMPLETION_MATRIX.md`](docs/FINAL_FEATURE_COMPLETION_MATRIX.md) | Audit of all core and Round 3 capabilities with completion status |
| [`docs/BRIEFREADY_DESIGN_PSYCHOLOGY_AND_DECISIONS.md`](docs/BRIEFREADY_DESIGN_PSYCHOLOGY_AND_DECISIONS.md) | Human-centred UI, typography, contrast, and cognitive load rationale |
| [`docs/FINAL_JUDGE_READINESS_REPORT.md`](docs/FINAL_JUDGE_READINESS_REPORT.md) | Prioritised P0/P1/P2 audit findings and judge readiness summary |
| [`docs/FINAL_TEST_RESULTS.md`](docs/FINAL_TEST_RESULTS.md) | Observed Maven, ESLint, Vitest, Vite, and Playwright verification counts |
