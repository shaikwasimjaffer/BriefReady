# BriefReady Round 3 — Pre-Deployment Checklist (No-Database Architecture)

- **Branch:** `round3-final-build`
- **Round 2 Baseline (`main` & `origin/main`):** `b2ed337` (untouched)
- **Storage Architecture:** Browser **IndexedDB** (`briefready_workspaces_v1`) for client-side multi-project persistence + bounded thread-safe **in-memory** backend store & in-memory Spring Security sessions (`BRIEFREADY_SESSION`). Zero PostgreSQL, Flyway, or JPA dependencies.

---

## 1. Exact Render Environment Variables (`briefready-3zpb`)

| Variable | Value / Requirement |
| :--- | :--- |
| `GEMINI_API_KEY` | Valid Google Gemini Developer API key (server-side only) |
| `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` | Strong 32-byte Base64 key or passphrase for AES-256-GCM Jira/Linear token encryption |
| `CORS_ALLOWED_ORIGINS` | `https://brief-ready-gray.vercel.app` |
| `SESSION_COOKIE_SECURE` | `true` |
| `SESSION_COOKIE_SAME_SITE` | `lax` |
| `TRUST_FORWARDED_HEADERS` | `true` |
| `FORWARD_HEADERS_STRATEGY` | `framework` |
| `DEMO_ACCOUNT_ENABLED` | `true` (set a custom `DEMO_ACCOUNT_PASSWORD` for public judging) |

---

## 2. Exact Vercel Settings (`brief-ready-gray`)

- **Production Branch:** `round3-final-build`
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **`VITE_API_BASE_URL`:** Leave **unset / empty** so `frontend/vercel.json` rewrites `/api/(.*)` to `https://briefready-3zpb.onrender.com/api/$1` (same-origin cookie & CSRF flow).
- **Never** add `GEMINI_API_KEY` or `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` to Vercel.

---

## 3. Production Smoke-Test Checklist

- [ ] `GET https://briefready-3zpb.onrender.com/api/health` returns `{"status":"UP","service":"BriefReady API"}`
- [ ] `https://brief-ready-gray.vercel.app/` loads with `0` console/network errors
- [ ] **Auth & Demo:** Open Try Judge Demo and verify credentials appear without creating a session; sign in explicitly, reload (session persists), sign out, and verify protected routes require auth
- [ ] **Workspaces & IndexedDB:** Run analysis, create project, refresh page (project persists via IndexedDB), edit & save `v2`, skip duplicate save, compare `v1` vs `v2`, restore `v1`
- [ ] **Client Collaboration:** Generate share link, open `/review/{token}` in incognito, approve/request changes, submit clarification answer, post comment, verify developer dashboard, revoke link
- [ ] **Exports & Integrations:** Download valid `.pdf` & `.docx`; optionally test Jira/Linear connection (`NOT LIVE-VERIFIED` until run against a real tenant)
