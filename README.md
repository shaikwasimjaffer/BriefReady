# BriefReady — Evidence-Grounded Project Requirement Clarification & Collaboration Platform

> **CodeCrafters India 2026 National Hackathon — Round 3: The Final Build**  
> **Team:** SoloCoder | **Participant:** Shaik Wasim Jaffer (Solo Participant)  
> **Repository:** https://github.com/shaikwasimjaffer/BriefReady  
> **Target Hosting:** Frontend `https://brief-ready-gray.vercel.app/` (Vercel) | Backend `https://briefready-3zpb.onrender.com` (Render, no database required)

---

## 1. Project Overview

**BriefReady** transforms informal, ambiguous, and incomplete client messages into verified, editable 15-section project briefs, prioritised clarification questions, project-type missing-information checklists, and deliverables—while strictly preserving the client's original wording and grounding every confirmed or unclear claim against exact character offsets.

In **Round 3 (The Final Build)**, BriefReady delivers all three committed product improvements using a database-free architecture (`IndexedDB` browser workspace persistence + thread-safe bounded in-memory Spring Boot runtime) that deploys directly onto Render and Vercel:
1. **Persistent Multi-Project Workspaces & Versioning:** Browser-side **IndexedDB** persistence (`briefready_workspaces_v1`) combined with Spring Security in-memory HTTP cookie sessions + CSRF protection, a seeded **Judge Demo Sandbox**, full project CRUD, duplicate-version suppression, immutable version snapshots, side-by-side version compare, and non-destructive restore.
2. **Client Collaboration & Approval Workflow:** Bounded thread-safe in-memory collaboration store (`client_reviews` capped with automatic expiry cleanup), cryptographically random 256-bit share links stored strictly as `SHA-256` token hashes, configurable expiration/revocation/permissions, an unauthenticated client review portal (`/review/{token}`), per-requirement approvals (`Pending Review`, `Approved`, `Changes Requested`, `Rejected`), separate client clarification answers (never mutating verified quotes), chronological discussion comments, and a Developer Client Review Dashboard.
3. **Professional Document Export & PM Integrations:** Server-side Apache PDFBox multi-page PDF export, editable Apache POI `.docx` export, AES-256-GCM encrypted in-memory integration credentials (`INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`), real **Atlassian Jira Cloud REST v3** and **Linear GraphQL** integrations with SSRF protection, connection testing, project/team discovery, selective confirmed-requirement export, and duplicate issue prevention.

---

## 2. Storage Model & Honest Limitations

- **No External Database Required:** PostgreSQL, Flyway, Spring Data JPA, and Spring Session JDBC have been removed so the Spring Boot backend boots standalone (`java -jar`) on Render.
- **What Survives Browser Refreshes:** Saved multi-project workspaces and version history persist across browser refreshes inside the user's browser profile via **IndexedDB** (re-syncing automatically to backend memory when exporting PDF/DOCX or creating links after a backend restart). *Note: IndexedDB is local to the browser profile and does not provide cross-device sync.*
- **What Is Ephemeral (Lost on Backend Restart/Redeploy):** In-memory HTTP sessions, dynamically registered accounts, active client review links, client approval/comment threads, encrypted Jira/Linear connections, and external issue mappings live in bounded in-memory backend maps for the running server process lifetime. The **Judge Demo** sandbox automatically re-seeds cleanly on every backend startup (`ApplicationReadyEvent`).

---

## 3. Architecture & Data Flow

```text
Browser (React 19 SPA + IndexedDB Workspace Cache / Same-Origin /api Proxy via Vite & Vercel)
   │
   ├── GET/POST /api/analysis, /api/requirements/verify ──▶ Spring AI 2.0 (Gemini) ─▶ SourceIntegrityGate ─▶ BriefAssembly
   ├── /api/auth/* (BRIEFREADY_SESSION + XSRF-TOKEN)      ──▶ Spring Security (In-Memory Sessions & Auth)
   ├── /api/projects/** (CRUD, v1..vN, Compare, Sync)    ──▶ IndexedDB <-> InMemoryBriefReadyStore
   ├── /api/reviews/** & /api/public/reviews/{token}      ──▶ Hashed Token Review Portal (Approvals, Answers, Comments)
   ├── /api/projects/*/export/{pdf,docx}                  ──▶ Apache PDFBox 3.0.4 & Apache POI XWPF 5.4.0
   └── /api/integrations/**                               ──▶ AES-256-GCM In-Memory Vault ─▶ Jira Cloud REST / Linear GraphQL
```

---

## 4. Technology Stack

| Layer | Technology & Version | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | React `19.3.1`, Vite `8.4.1`, Tailwind CSS `4.3.5`, Lucide React `1.87.0`, IndexedDB | Multi-project dashboard, browser persistence, version drawer, `/review/:token` portal, export/PM modal |
| **Backend API** | Java `21`, Spring Boot `4.2.0`, Spring Web MVC, Validation, Spring Security | REST controllers, in-memory cookie/CSRF security, bounded `AnalysisTrafficGuard`, `ClientIpResolver` |
| **Runtime Store** | `InMemoryBriefReadyStore` (capacity-bounded synchronized maps + expiry pruning) | Ephemeral session users, workspaces, hashed review tokens, approvals/comments, encrypted PM connections |
| **AI Pipeline** | Spring AI `2.0.0` (`spring-ai-starter-model-google-genai`), Google Gemini (`gemini-3.5-flash-lite`) | Structured JSON extraction (`45s` bounded timeout, JSON prompt isolation, secret redaction) |
| **Exports & PM** | Apache PDFBox `3.0.4`, Apache POI `5.4.0`, AES-256-GCM, JDK `HttpClient` | Server PDF/DOCX document generation, encrypted credential storage, Jira Cloud REST & Linear GraphQL |

---

## 5. Environment Variables

See `.env.example`, `backend/.env.example`, and `frontend/.env.example`:
- `PORT` (`8080` default; respected dynamically on Render)
- `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-3.5-flash-lite`), `AI_TIMEOUT_SECONDS` (`45`)
- `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` (32-byte Base64 or passphrase; **required** for encrypting Jira/Linear tokens)
- `DEMO_ACCOUNT_ENABLED` (`true`), `DEMO_ACCOUNT_EMAIL`, `DEMO_ACCOUNT_PASSWORD`, `DEMO_ACCOUNT_NAME`
- `CORS_ALLOWED_ORIGINS`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_SAME_SITE`, `TRUST_FORWARDED_HEADERS`, `FORWARD_HEADERS_STRATEGY`
- `VITE_API_BASE_URL` *(leave empty in dev/Vercel to route via same-origin `/api` proxy for seamless `HttpOnly` cookie sessions)*

---

## 6. Local Development Setup

### Prerequisites
- Java 21+, Node.js 20+ *(no database server required)*

### 1. Run Spring Boot Backend
```bash
cd backend
# Set GEMINI_API_KEY and INTEGRATION_CREDENTIAL_ENCRYPTION_KEY
./mvnw spring-boot:run
```

### 2. Run React Frontend
```bash
cd frontend
npm ci
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` directly to `http://localhost:8080`.

---

## 7. Production Deployment Architecture (Render + Vercel, Zero Database)

1. **Backend (`backend/Dockerfile`):** Deploy branch `round3-final-build` on Render Web Service (`briefready-3zpb.onrender.com`) with `GEMINI_API_KEY`, `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`, `CORS_ALLOWED_ORIGINS=https://brief-ready-gray.vercel.app`, `TRUST_FORWARDED_HEADERS=true`, `SESSION_COOKIE_SECURE=true`, and `SESSION_COOKIE_SAME_SITE=lax`.
2. **Frontend (`frontend/vercel.json`):** Deploy branch `round3-final-build` (`Root Directory: frontend`) on Vercel (`brief-ready-gray.vercel.app`) with `/api/(.*)` rewrite proxying directly to `https://briefready-3zpb.onrender.com/api/$1`.
