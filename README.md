# BriefReady

BriefReady turns unstructured client messages into structured, quote-verified project requirements, surfaces missing scope decisions and clarification questions, and generates editable briefs, client sign-off links, and `.pdf`/`.docx` deliverables.

- **Live App:** https://brief-ready-gray.vercel.app/
- **API Health:** https://briefready-3zpb.onrender.com/api/health
- **Repository:** https://github.com/shaikwasimjaffer/BriefReady (active branch: `round3-final-build`; `main` holds the Round 2 baseline)

---

## Core Capabilities

### Requirement Extraction & Verification
- **Raw Request Intake:** Accepts up to `10,000` UTF-16 characters verbatim (`Auto-detect`, `WEBSITE_WEB_APP`, `MOBILE_APP`, or `API_BACKEND_SERVICE`).
- **Source Integrity Gate:** `SpringAiGeminiExtractor` extracts candidate items with strict-JSON sanitization and one schema retry; `SourceIntegrityGateService` verifies every `CONFIRMED` requirement against exact UTF-16 `[start..end)` substrings in the original message (`VERIFIED`, `POSITION_CORRECTED`, `UNVERIFIED`).
- **Gaps, Ranked Questions & Editable Brief:** Flags vague terms, evaluates missing-information rules per project type, prioritizes up to `8` clarification questions (`HIGH` / `MEDIUM` / `LOW`), and updates an editable 15-section brief and deliverables checklist while marking unconfirmed fields `To be confirmed.` and alerting on stale edits.
- **Markdown Copy Bar:** Quick-copy controls inside `Overview` copy formatted Markdown for the executive summary, open questions, deliverables, brief, or full report.

### Multi-Project Workspaces & Versioning
- **Browser IndexedDB + Backend Sync:** Saves multiple project workspaces in browser IndexedDB (`briefready_workspaces_v1`) so projects survive page reloads and backend restarts, automatically calling `PUT /api/projects/{projectId}/sync` if missing from backend memory.
- **Immutable Snapshots & Diffs:** Computes sorted-key `SHA-256` payload digests (`PayloadSerializationService`) to skip identical saves, supports side-by-side diffs (`vL` vs `vR`), and restores older versions as new incremented snapshots without overwriting history.

### Client Review & Delivery Exports
- **Unauthenticated Client Portal (`/review/:token`):** Issues 256-bit `SecureRandom` share links (only `SHA-256` digests are stored server-side) with configurable expiry and permissions. Clients can record `APPROVED`, `CHANGES_REQUESTED`, or `REJECTED` decisions, answer clarification questions, and post comments without signing in. Links can be revoked from `Client Reviews`.
- **PDF & Word Export:** Exports client-ready A4 `.pdf` files via Apache PDFBox `3.0.4` and `.docx` files via Apache POI `5.4.0`.
- **Jira Cloud & Linear Vault (SSRF-Guarded):** Encrypts API tokens at rest in backend memory (`AES-256-GCM` via `IntegrationCryptoService`), blocks `http://` and loopback/private/metadata URLs (`HttpPmProviderClient` rejects e.g. `169.254.169.254` with `400`), tests targets, and exports only eligible verified `CONFIRMED` items without duplicates.

---

## Architecture & Data Persistence

```text
Browser (React 19 SPA + IndexedDB: briefready_workspaces_v1)
  │
  ├── same-origin /api/* (Vite dev proxy -> :8080 | Vercel rewrite -> Render)
  ▼
Spring Boot 4.2 REST API (Java 21)
  ├── Spring Security (BRIEFREADY_SESSION HttpOnly cookie + X-XSRF-TOKEN)
  ├── Gemini Extraction -> SourceIntegrityGateService -> BriefAssemblyService
  ├── DocumentExportService (PDFBox / POI) & HttpPmProviderClient (Jira / Linear)
  └── InMemoryBriefReadyStore (bounded RAM caches; seeded Judge Demo on boot)
```

BriefReady intentionally runs **without PostgreSQL or any external database** so the backend deploys standalone on free-tier container hosting:

| Data | Storage | Survives Refresh? | Survives Backend Restart? |
| :--- | :--- | :--- | :--- |
| Saved projects & versions (`v1..vN`) | Browser IndexedDB + Backend RAM cache | Yes | Yes, within the same browser profile (`PUT /sync`) |
| Registered accounts & HTTP sessions | Backend memory (`InMemoryBriefReadyStore`) | Yes, while server stays up | No (`Judge Demo` re-seeds on every startup) |
| Review links, decisions, Q&A & comments | Backend bounded maps (max `500` reviews) | Yes, while server stays up | No |
| Encrypted Jira/Linear tokens & mappings | Backend memory (`AES-256-GCM`) | Yes, while server stays up | No |

---

## Tech Stack

| Layer | Stack |
| :--- | :--- |
| Frontend | React `19.3.1`, Vite `8.4.0`, Tailwind CSS `4.3.5`, Lucide React `1.87.0` |
| Backend | Java `21`, Spring Boot `4.2.0` (`WebMVC`, `Security`, `Validation`), Spring AI `2.0.0` (`google-genai`) |
| Exports & HTTP | Apache PDFBox `3.0.4`, Apache POI `5.4.0` (`poi-ooxml`), JDK `HttpClient` |
| Tooling & Tests | Maven Wrapper (`mvnw`), JUnit 5, Spring MockMvc, Vitest `5.1.2`, ESLint `10.15.0` |

---

## Run Locally

### Prerequisites
- **Java 21** (Temurin or equivalent JDK)
- **Node.js 20+** and `npm`
- **Google Gemini API Key** (from Google AI Studio) — needed only for live `/api/analysis` calls

### 1. Clone and switch branch
```bash
git clone https://github.com/shaikwasimjaffer/BriefReady.git
cd BriefReady
git switch round3-final-build
```

### 2. Start the backend
Spring Boot does not read `.env` files automatically; export variables in your shell before starting.

**PowerShell (Windows):**
```powershell
cd backend
$env:GEMINI_API_KEY="your-google-gemini-api-key"
$env:INTEGRATION_CREDENTIAL_ENCRYPTION_KEY="replace-with-local-passphrase-or-base64-key"
.\mvnw.cmd spring-boot:run
```

**bash / zsh (macOS / Linux):**
```bash
cd backend
chmod +x mvnw
export GEMINI_API_KEY="your-google-gemini-api-key"
export INTEGRATION_CREDENTIAL_ENCRYPTION_KEY="replace-with-local-passphrase-or-base64-key"
./mvnw spring-boot:run
```

Confirm startup:
```bash
curl http://localhost:8080/api/health
# {"service":"BriefReady API","status":"UP"}
```

### 3. Start the frontend
In a second terminal from `BriefReady/`:
```bash
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` to `http://localhost:8080` automatically (`frontend/vite.config.js`).

### 4. Try the workspace flow
- On the landing page, click **Load sample request** and **Analyze request** (requires `GEMINI_API_KEY`).
- Or click **Try Judge Demo** -> **Fill sign-in fields** -> **Sign In** to open pre-seeded demo workspaces without running an AI call.

---

## Running Tests

### Backend (`62` tests across `12` suites; mocked Gemini responses, zero API quota used)
```powershell
cd backend
.\mvnw.cmd clean package
```

### Frontend (`34` tests across `5` Vitest files, ESLint, and Vite production build)
```bash
cd frontend
npm run lint
npx vitest run
npm run build
```

---

## Environment Variables

Templates are provided in [backend/.env.example](backend/.env.example) and [frontend/.env.example](frontend/.env.example). Never commit secrets or place `GEMINI_API_KEY` in any `VITE_*` variable.

| Variable | Scope | Default | Notes |
| :--- | :--- | :--- | :--- |
| `PORT` | Backend | `8080` | Injected automatically by Render |
| `GEMINI_API_KEY` | Backend | `UNSET` | Server-only Google AI key (`503` returned if unset) |
| `GEMINI_MODEL` | Backend | `gemini-3.5-flash-lite` | Override Gemini model ID |
| `GEMINI_MAX_TOKENS` | Backend | `8192` | Max output token budget |
| `AI_TIMEOUT_SECONDS` | Backend | `45` | Server-side AI request timeout |
| `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` | Backend | Empty | Secret/32-byte key for `AES-256-GCM` PM token vault |
| `CORS_ALLOWED_ORIGINS` | Backend | `http://localhost:5173,http://localhost:4173` | Must include Vercel origin in production |
| `SESSION_COOKIE_SECURE` | Backend | `false` | Set `true` behind HTTPS proxy |
| `SESSION_COOKIE_SAME_SITE` | Backend | `lax` | Session cookie `SameSite` policy |
| `TRUST_FORWARDED_HEADERS` | Backend | `false` | Set `true` on Render so rate limiting reads real client IPs |
| `FORWARD_HEADERS_STRATEGY` | Backend | `framework` | Spring Boot proxy header handling |
| `DEMO_ACCOUNT_ENABLED` | Backend | `true` | Enables Judge Demo account seeding |
| `VITE_API_BASE_URL` | Frontend | Empty | Leave empty so `/api/*` uses Vite proxy / Vercel rewrite |
| `VITE_API_PROXY_TARGET` | Frontend | `http://localhost:8080` | Local Vite dev proxy destination |

---

## Known Limitations

- IndexedDB workspaces are scoped to a single browser profile and do not sync across devices.
- Backend sessions, client review links, feedback records, and encrypted PM credentials live in process RAM and clear on backend restart/redeploy.
- Free-tier Render containers sleep after inactivity; the first request after idle may take ~15–40 seconds to wake.
- Jira Cloud REST v3 and Linear GraphQL exports require user-supplied personal credentials; automated tests cover validation, encryption, SSRF blocking, and mocked HTTP behavior rather than live external SaaS tenants.

---

## Further Documentation

- [Architecture](docs/ARCHITECTURE.md) | [API Reference](docs/API_REFERENCE.md) | [Security](docs/SECURITY.md)
- [Testing](docs/TESTING.md) | [Deployment](docs/DEPLOYMENT.md) | [Troubleshooting](docs/TROUBLESHOOTING.md) | [Contributing](CONTRIBUTING.md)
