# BriefReady — Evidence-Grounded Project Requirement Review Platform

BriefReady converts informal client project requests into structured, reviewable project briefs with deterministic source verification, context-aware missing-information checks, and impact-prioritised clarification questions.

**Repository:** `https://github.com/shaikwasimjaffer/BriefReady`  
**Deployment Status:** Ready for deployment (no public URLs claimed until deployed and verified).

---

## Architecture Overview

- **Frontend (`frontend/`):** React 19, Vite 8, Tailwind CSS v4, Lucide React.
- **Backend (`backend/`):** Java 21, Spring Boot 4.2.0, Spring Web, Spring Validation, Spring AI 2.0.0 (`spring-ai-starter-model-google-genai`, default model `gemini-3.5-flash-lite`).
- **Stateless MVP Design:** No database, no user accounts, no authentication, no persistent project history.

### Key Endpoints

- `GET /api/health` — Returns `{"status":"UP","service":"BriefReady API"}` (does not require `GEMINI_API_KEY`).
- `POST /api/requirements/verify` — Runs the deterministic Source Integrity Gate on supplied requirements.
- `POST /api/analysis` — Full pipeline: Spring AI Gemini extraction → Source Integrity Gate → Project-Type Missing Checklist → Impact-Based Question Prioritisation → 15-Section Editable Brief & Deliverables Assembly.

---

## Environment Variables

### Backend (`backend/`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for `/api/analysis`) | `UNSET` | Google AI Studio Gemini API key (server-side only) |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model identifier |
| `GEMINI_MAX_TOKENS` | No | `8192` | Maximum model output tokens |
| `CORS_ALLOWED_ORIGINS` | Yes (in prod) | `http://localhost:5173,http://localhost:4173` | Comma-separated allowed frontend origins (must match exact origin without trailing slash) |
| `AI_TIMEOUT_SECONDS` | No | `45` | Timeout for AI provider calls (cancels timed-out work on timeout) |
| `ANALYSIS_RATE_LIMIT_PER_MINUTE` | No | `20` | Per-instance per-IP rate limit on `POST /api/analysis` |
| `ANALYSIS_MAX_CONCURRENT_REQUESTS` | No | `4` | Per-instance concurrent analysis cap on `POST /api/analysis` |
| `PORT` | Platform-provided | `8080` | HTTP port bound by Spring Boot (`server.port=${PORT:8080}`) |

### Frontend (`frontend/`)

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | Yes (in prod) | `http://localhost:8080` | Public base URL of the deployed Spring Boot backend (no trailing `/api`) |

---

## Obtaining a Gemini API Key

1. Sign in to Google AI Studio (`https://aistudio.google.com/`).
2. Create an API key and store it strictly in your backend environment (`GEMINI_API_KEY`).
3. Never place API keys in `frontend/.env`, `VITE_*` variables, Docker build arguments, or Git commits.

---

## Local Development

### 1. Start the Backend (PowerShell)

```powershell
Set-Location "backend"
$env:GEMINI_API_KEY="your-google-ai-studio-api-key"
.\mvnw.cmd spring-boot:run
```

Verify health:

```powershell
Invoke-RestMethod -Uri "http://localhost:8080/api/health" -Method Get
```

### 2. Start the Frontend (PowerShell)

```powershell
Set-Location "frontend"
npm ci
npm run dev
```

Open `http://localhost:5173`.

---

## Automated Tests & Build Verification

### Backend Tests & JAR Build (no API key required)

```powershell
Set-Location "backend"
.\mvnw.cmd clean package
```

### Frontend Lint, Tests & Production Build

```powershell
Set-Location "frontend"
npm ci
npm run lint
npm test
npm run build
```

---

## Public Deployment Setup

### Backend — Koyeb Web Service (Docker, Free Tier)

1. Create a Web Service connected to `https://github.com/shaikwasimjaffer/BriefReady` (`main` branch).
2. Set **Work directory / build context** to `backend`, **Builder** to `Dockerfile`, and **Dockerfile path** (relative to the `backend` build context) to `Dockerfile`.
3. Configure **Port**: `8080` and **Health check path**: `/api/health`.
4. Add environment variables directly in the Koyeb dashboard:
   - `GEMINI_API_KEY` (Secret)
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `AI_TIMEOUT_SECONDS=45`
   - `ANALYSIS_RATE_LIMIT_PER_MINUTE=20`
   - `ANALYSIS_MAX_CONCURRENT_REQUESTS=4`
   - `PORT=8080`
   - `CORS_ALLOWED_ORIGINS=https://your-frontend-domain.onrender.com`
5. Note architecture and free-tier limits: `AnalysisTrafficGuard` provides per-instance rate limiting and concurrency bounds (not distributed across clustered replicas), and Koyeb Free provides 512 MB RAM / 0.1 vCPU (1 free instance per organisation) and scales down to zero after 1 hour of inactivity (~15–40s cold start on first request).

To verify the Docker build locally from the `backend` build context:

```powershell
Set-Location "backend"
docker build -f Dockerfile -t briefready-backend .
```

### Frontend — Render Static Site (Free Tier)

1. Create a **Static Site** connected to `https://github.com/shaikwasimjaffer/BriefReady` (`main` branch).
2. **Root Directory:** `frontend`
3. **Build Command:** `npm ci && npm run build`
4. **Publish Directory:** `dist`
5. Add **Environment Variable** before building: `VITE_API_BASE_URL=https://your-backend-domain.koyeb.app`.
6. Update `CORS_ALLOWED_ORIGINS` on Koyeb to match the exact Render Static Site origin and verify in an incognito browser.
