# BriefReady – Evidence-Grounded Project Requirement Review Platform

## 1. Project Overview

**BriefReady** is an evidence-grounded project requirement clarification web platform built for **CodeCrafters India 2026 National Hackathon (Round 2 – The Build)** by team **SoloCoder** (`Shaik Wasim Jaffer`). It converts an informal, unstructured client message into a verified, editable 15-section project brief, prioritised clarification questions, project-type missing-information checks, and deliverables—while strictly preserving the client's original wording and clearly separating verified facts from assumptions or missing details (`"To be confirmed."`).

---

## 2. Problem Statement

Freelancers, independent developers, and small software teams commonly receive informal project requests over chat or email that omit critical architectural, scope, content, timeline, and acceptance decisions. Handing an unverified summary straight to an AI generator often produces confident-looking specifications that quietly invent requirements never stated by the client. BriefReady solves this by treating LLM extraction as an untrusted proposal, deterministically checking every confirmed/unclear claim against exact substrings of the original message, flagging omitted project-type decisions, and prioritizing the questions needed before quoting or coding.

---

## 3. Features

- **Verbatim Client Input Preservation (`<= 10,000` chars):** Captures raw client messages unmodified for zero-based UTF-16 character span (`[sourceStart, sourceEnd)`) quotation verification, with Sample Load, Clear, and non-blocking accessible confirmation dialogs (`ConfirmDialog.jsx`).
- **Four Project Category Modes:** `AUTO_DETECT`, `WEBSITE_WEB_APP`, `MOBILE_APP`, and `API_BACKEND_SERVICE` with confidence level and rationale.
- **Confirmed / Unclear / Missing Classification:** Separates explicit requirements (`CONFIRMED`), ambiguous statements (`UNCLEAR`), and omitted details (`MISSING`), paired with detected vague phrases (`whyUnclear`, `clarificationDirection`).
- **Deterministic Source Integrity Gate (`SourceIntegrityGateService`):** Verifies quotations verbatim against the raw input across `VERIFIED`, `POSITION_CORRECTED`, `UNVERIFIED`, and `NOT_APPLICABLE` states, keeping unverified items out of confirmed brief scope.
- **Context-Aware Missing-Information Checklist (`MissingInformationChecklistService`):** Evaluates bounded domain rules (`6` Web, `6` Mobile, `5` API, `3` Fallback) using `\b` word-boundary checks and categorises omissions into three decision tiers.
- **Impact-Based Clarification Question Prioritisation (`QuestionPrioritisationService`):** Ranks deduplicated questions (`<= 8`) into `HIGH`, `MEDIUM`, and `LOW` tiers across five impact dimensions (`PROJECT_SCOPE`, `TECHNICAL_ARCHITECTURE`, `DEVELOPMENT_EFFORT`, `DELIVERY_TIMELINE`, `ACCEPTANCE_CRITERIA`).
- **Synchronised 15-Section Editable Brief & Deliverables Checklist:** Auto-growing inline section editors (`15` brief sections + timeline) with non-destructive `"Outdated"` / `"Refresh"` synchronisation guards, immutable `"Original Server Quote"` preservation on edits, inline deliverables management, and contextual inspector panel (`PropertiesPanel.jsx`).
- **Five Markdown Clipboard Copy Actions:** Copies tailored Markdown for **Project Brief**, **Requirements**, **Questions**, **Deliverables**, or **Full Analysis** directly to the clipboard without additional backend calls.

---

## 4. Complete Application Workflow

1. **Request Submission:** Paste an informal client message (`<= 10,000` chars), choose a `ProjectType`, and review the pre-submit **External AI Processing Disclosure**.
2. **Input Preservation:** Frontend and backend retain exact UTF-16 character positions without stripping internal spacing.
3. **Structured AI Extraction:** Spring Boot isolates input via Jackson JSON (`SerializedClientInput`) and calls Google Gemini (`gemini-3.5-flash-lite`) via Spring AI `2.0.0`.
4. **Deterministic Verification:** `SourceIntegrityGateService` verifies quotes and computes canonical `[sourceStart, sourceEnd)` positions or flags `UNVERIFIED`.
5. **Domain Checklist Enrichment:** `MissingInformationChecklistService` resolves project type and appends missing domain decisions marked `"To be confirmed."`.
6. **Question Ranking:** `QuestionPrioritisationService` scores impact dimensions, deduplicates, and caps questions at `<= 8`.
7. **Brief & Deliverables Assembly:** `BriefAssemblyService` builds the 15-section brief and deliverables checklist while excluding unverified claims from confirmed scope.
8. **Human Review & Copy:** Developer reviews sidebar sections, inspects provenance in the right-hand inspector, edits inline (preserving server quotes), and copies Markdown outputs to the clipboard.

---

## 5. Architecture

Production request flow across public cloud services:

```text
Browser → Vercel React Frontend (https://brief-ready-gray.vercel.app/) → Render Spring Boot API (https://briefready-3zpb.onrender.com) → Google Gemini (gemini-3.5-flash-lite) → Backend Verification and Brief Assembly → React Workspace
```

- **Browser / SPA (`frontend/`):** Static React `19.3.1` + Vite `8.4.1` + Tailwind CSS `4.3.5` bundle hosted on Vercel. Holds session state strictly in memory (zero cookies, zero `localStorage`, zero client-side AI keys).
- **Stateless REST & Protection Layer (`backend/`):** Java `21` + Spring Boot `4.2.0` Docker container hosted on Render (`backend/Dockerfile`). Enforces Jakarta Bean Validation, origin-normalized CORS (`CorsConfig`), and in-memory per-IP rate limiting + concurrency semaphore (`AnalysisTrafficGuard`).
- **AI & Deterministic Pipeline (`service/`):** `SpringAiGeminiExtractor` (`45s` virtual-thread timeout, JSON MIME enforcement, key redaction) → `SourceIntegrityGateService` → `MissingInformationChecklistService` → `QuestionPrioritisationService` → `BriefAssemblyService`.

---

## 6. Technology Stack

| Layer | Technology / Service & Version | Role |
| :--- | :--- | :--- |
| **Frontend Runtime** | React `19.3.1`, Vite `8.4.1`, Tailwind CSS `4.3.5`, Lucide React `1.87.0` | Three-region requirement review workspace, inline editors, `stateSync`, clipboard export |
| **Frontend Hosting** | Vercel | Public static SPA serving `frontend/dist` at `https://brief-ready-gray.vercel.app/` |
| **Backend Runtime** | Java `21`, Spring Boot `4.2.0`, Spring Web MVC, Spring Validation, Jackson | Stateless REST API, validation perimeter, deterministic verification & assembly |
| **AI Integration** | Spring AI `2.0.0` (`spring-ai-starter-model-google-genai`) → Google Gemini (`gemini-3.5-flash-lite`) | Structured JSON extraction (`temperature=0.1`, `max-output-tokens=8192`) |
| **Backend Hosting** | Render (Docker via `backend/Dockerfile`, Eclipse Temurin `21-jdk` → `21-jre`) | Public API serving `https://briefready-3zpb.onrender.com` |
| **Automated Testing** | JUnit 5, Spring Boot MockMvc, Mockito, Vitest `5.1.2`, Testing Library, ESLint `10.15.0` | Deterministic unit/controller/component suites (AI mocked in CI runs) |

---

## 7. Live Demo

- **Public Frontend (Vercel):** https://brief-ready-gray.vercel.app/
- **Public Backend API (Render):** https://briefready-3zpb.onrender.com
- **Public Backend Health:** https://briefready-3zpb.onrender.com/api/health *(Expected HTTP `200`: `{"status":"UP","service":"BriefReady API"}`)*

### Quick End-to-End Verification Steps
1. Optionally wake/check the backend at `https://briefready-3zpb.onrender.com/api/health`.
2. Open `https://brief-ready-gray.vercel.app/` (no authentication required).
3. Submit a request (e.g., `Build a modern website quickly.`) or click **Load sample request** and click **Analyze Request**.
4. Review the Verified/Unclear/Missing counts, source quote spans, Missing Information checklist, Prioritised Questions, 15-section Editable Brief, and Deliverables checklist, test inline edits, and test all 5 Markdown copy buttons.

---

## 8. GitHub Repository

- **Repository:** https://github.com/shaikwasimjaffer/BriefReady
- **Primary Branch:** `main`
- **Repository Structure:**
  - `frontend/` — React `19` + Vite `8` + Tailwind `4` SPA and Vitest suite
  - `backend/` — Java `21` + Spring Boot `4.2.0` + Spring AI `2.0.0` backend, `Dockerfile`, and JUnit suite
  - `.env.example` — Non-secret environment variable template

---

## 9. Backend API Endpoints

| Method & Path | Description | Key Input / Output Behaviour |
| :--- | :--- | :--- |
| `GET /api/health` | Service health check | Returns HTTP `200` `{"status":"UP","service":"BriefReady API"}` without requiring `GEMINI_API_KEY`. |
| `POST /api/analysis` | Full requirement extraction & brief assembly | Accepts `{"rawText":"...","projectType":"AUTO_DETECT"}` (`@NotBlank`, `@Size(max=10_000)`). Returns `AnalysisResponse` (`counts`, verified `requirements`, `vagueExpressions`, `missingInformationChecklist`, `clarificationQuestions`, 15-section `brief`, `deliverablesChecklist`, `humanReviewNotice`). Maps invalid input (`400`), rate/quota limits (`429`), bad AI output (`502`), unset key/unavailable (`503`), and timeout (`504`). |
| `POST /api/requirements/verify` | Deterministic source quotation verification | Accepts `originalProjectRequest` + up to `100` requirements; recalculates canonical UTF-16 `[sourceStart, sourceEnd)` positions and verification statuses. |

---

## 10. Environment Variables

### Frontend (`frontend/.env` / Vercel)
Checked against `frontend/src/api/analysisClient.js` (which strips trailing slashes and any trailing `/api` before calling `${API_BASE_URL}/api/analysis`):

| Variable | Production Value | Notes |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `https://briefready-3zpb.onrender.com` | Backend origin base URL (do **not** append `/api`). Never place `GEMINI_API_KEY` in any `VITE_*` variable. |

### Backend (`backend/src/main/resources/application.properties` / Render)

| Variable | Default / Production Value | Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | **Secret** *(Render secret env var; `UNSET` if omitted)* | Google Gemini Developer API key (server-side only; never committed or exposed in client bundles). |
| `PORT` | `8080` *(set automatically by Render)* | Embedded Spring Boot HTTP port. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Configured Gemini model ID (with `temperature=${GEMINI_TEMPERATURE:0.1}` and `max-output-tokens=${GEMINI_MAX_TOKENS:8192}`). |
| `CORS_ALLOWED_ORIGINS` | `https://brief-ready-gray.vercel.app` *(local default: `http://localhost:5173,http://localhost:4173`)* | Exact allowed frontend origin(s), comma-separated (`CorsConfig` normalizes trailing slashes). |
| `AI_TIMEOUT_SECONDS` | `45` | Virtual-thread AI call timeout before HTTP `504`. |
| `ANALYSIS_RATE_LIMIT_PER_MINUTE` | `20` | Per-client-IP sliding window limit (`AnalysisTrafficGuard`). |
| `ANALYSIS_MAX_CONCURRENT_REQUESTS` | `4` | Global in-memory concurrent AI request permit limit. |

---

## 11. Local Development Setup

### Prerequisites
- Java `21` JDK
- Node.js `22+` and `npm`
- Server-side `GEMINI_API_KEY` for live analysis

### Run Backend Locally

```powershell
Set-Location "backend"
$env:GEMINI_API_KEY="your-google-gemini-api-key"
.\mvnw.cmd spring-boot:run
```

### Run Frontend Locally

```powershell
Set-Location "frontend"
$env:VITE_API_BASE_URL="http://localhost:8080"
npm ci
npm run dev
```

Open `http://localhost:5173`.

---

## 12. Production Deployment Architecture

- **Frontend (Vercel):** Connected to `https://github.com/shaikwasimjaffer/BriefReady` (`main`), root directory `frontend`, Vite framework (`npm run build` → `dist`), configured with `VITE_API_BASE_URL=https://briefready-3zpb.onrender.com`.
- **Backend (Render Docker):** Connected to `https://github.com/shaikwasimjaffer/BriefReady` (`main`), root directory `backend`, built from `backend/Dockerfile` (multi-stage Maven `eclipse-temurin:21-jdk` build into `eclipse-temurin:21-jre` runtime), health check `/api/health`, configured with server-side `GEMINI_API_KEY` and `CORS_ALLOWED_ORIGINS=https://brief-ready-gray.vercel.app`.

---

## 13. Testing

### Local Automated Verification (Zero External AI Calls Required)

```powershell
# Backend JUnit 5 + MockMvc + Mockito suite
Set-Location "backend"
.\mvnw.cmd clean test

# Frontend ESLint, Vitest & Vite production bundle
Set-Location "frontend"
npm ci
npm run lint
npm test
npm run build
```

### Live Public End-to-End Verification
Run against `https://brief-ready-gray.vercel.app/` connected to `https://briefready-3zpb.onrender.com` (checking `/api/health` HTTP `200`, `POST /api/analysis` CORS HTTP `200`, editing, reclassification, deliverables toggling, all 5 clipboard buttons, and desktop/tablet/mobile responsive viewports `1440×900`, `1366×768`, `768×1024`, `390×844`, `360×800`).

---

## 14. Security and Privacy

- **Zero Persistent Database Storage:** No database or JPA drivers exist; submitted client inquiries exist only in browser React memory and request-scoped JVM heap.
- **External AI Disclosure:** `RequestForm.jsx` displays a visible notice before submission informing users that text is processed externally by Google Gemini and advising against pasting credentials or regulated personal data.
- **Prompt Input Isolation:** `SpringAiGeminiExtractor` serializes client input inside a typed Jackson `SerializedClientInput(requestedProjectTypeHint, untrustedClientRequest)` JSON block rather than raw string interpolation.
- **Secret Hygiene:** `GEMINI_API_KEY` lives exclusively server-side (`apikey.txt` and `.env` are gitignored), `SECRET_PATTERN` redacts `AIza...` / `key=` tokens from error messages, and `vite build` bundles contain zero backend secrets.
- **Traffic & Perimeter Caveats:** `AnalysisTrafficGuard` (`ConcurrentHashMap` + `Semaphore`) enforces per-instance rate/concurrency limits (without background eviction of inactive IP keys), and `X-Forwarded-For` relies on trusted reverse-proxy sanitization on Render.

---

## 15. Known Limitations

- **Cold Starts & Single-Instance Guard:** Render Free tier services sleep during inactivity (~15–50s first-request warmup), and rate limiting is per JVM instance rather than distributed.
- **Lexical Verification Scope:** `SourceIntegrityGateService` verifies literal UTF-16 substring presence—not semantic meaning—so trailing punctuation differences (e.g., an added period) are conservatively flagged `UNVERIFIED`.
- **Advisory Brief Narrative Fields:** `projectOverview`, `projectObjective`, and `assumptionsRequiringConfirmation` are AI-drafted prose requiring human review before sharing.
- **Round 2 Intentional Exclusions:** No database persistence, user accounts, client collaboration/sign-off links, native PDF/DOCX file download, or Jira/Linear export exist in Round 2 (all scoped cleanly to Round 3).
- **Evaluation Scope:** All checks rely on unit/component/E2E verification rather than independent external freelancer trials or a 10–20 labelled quantitative benchmark.

---

## 16. Round 3 Roadmap

Planned post-Round 2 improvements (not claimed as implemented in Round 2):

1. **Persistent Multi-Project Workspaces:** Opt-in authentication and PostgreSQL + Spring Data JPA project storage enabling saved inquiries, revision history, and follow-up change diffs.
2. **Client Collaboration and Approval Workflow:** Scoped shareable client links allowing clients to answer clarification questions inline and stamp recorded scope approvals.
3. **Professional Export (PDF/DOCX) and PM Integrations (Jira/Linear):** Formatted client-ready PDF/DOCX document generation alongside one-way backlog push of confirmed deliverables and requirements to Jira and Linear.
