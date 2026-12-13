# BriefReady Troubleshooting Guide

Diagnostics and targeted corrections for common frontend, backend, and hosting issues.

---

## 1. Frontend & Browser Issues

### Frontend cannot reach backend (`Unable to reach the BriefReady backend server`)
- **Symptom:** Running analysis or signing in shows connection failure in the UI.
- **Likely Cause:** The Spring Boot backend (`http://localhost:8080`) is not running, or `VITE_API_PROXY_TARGET` points to the wrong port.
- **Diagnosis:** Check backend availability with `curl http://localhost:8080/api/health`. Inspect [`frontend/vite.config.js`](../frontend/vite.config.js).
- **Fix:** Start the backend in Terminal 1 (`./mvnw spring-boot:run` or `.\mvnw.cmd spring-boot:run`), wait for `Started BackendApplication`, and ensure `VITE_API_PROXY_TARGET` is unset or `http://localhost:8080`.
- **Verification:** `curl http://localhost:5173/api/health` returns `{"service":"BriefReady API","status":"UP"}`.

### `npm` / `npm ci` fails or `Node.js not found`
- **Symptom:** Terminal reports `'node' is not recognized` or dependency resolution errors.
- **Likely Cause:** Node.js 20+ is missing or `npm` ran from the repo root instead of `frontend/`.
- **Diagnosis:** Run `node -v` and `npm -v`; confirm `pwd` ends in `BriefReady/frontend`.
- **Fix:** Install Node.js 20 LTS+, `cd frontend`, and run `npm ci`.
- **Verification:** `npm run lint` exits cleanly with code `0`.

### Vite port `5173` already in use
- **Symptom:** Vite starts on `5174` instead of `5173`, triggering CORS rejections if calling `:8080` directly.
- **Diagnosis:** Check occupying processes (`lsof -i :5173` on macOS/Linux; `Get-NetTCPConnection -LocalPort 5173` on Windows).
- **Fix:** Stop the stale Node process or run `npm run dev -- --port 5173`. If using an alternate port directly without the proxy, add it to `CORS_ALLOWED_ORIGINS`.

### CORS or `403` CSRF errors on mutations
- **Symptom:** `POST /api/projects` or `/api/auth/login` fails with HTTP `403` or browser CORS error.
- **Likely Cause:** Browser accessed `http://127.0.0.1:5173` (not `http://localhost:5173` in `CORS_ALLOWED_ORIGINS`), or `VITE_API_BASE_URL` bypassed the same-origin proxy so cross-origin `XSRF-TOKEN` was unreadable.
- **Fix:** Open `http://localhost:5173` (exact match in `CORS_ALLOWED_ORIGINS`), keep `VITE_API_BASE_URL` empty in `.env`, and clear stale site cookies.

### Saved project missing or IndexedDB write failed (`QuotaExceededError`)
- **Symptom:** Project save displays `"Browser storage (IndexedDB) could not commit..."` or projects disappear across different browsers.
- **Likely Cause:** Browser storage quota full, private/incognito profile blocking IndexedDB, or opening a different browser/profile (`Chrome` vs `Edge`).
- **Fix:** Clear unused saved projects inside **My Projects**, ensure non-incognito regular browser storage if long-term local persistence is needed, and remember IndexedDB is per-browser-profile.

---

## 2. Backend & AI Issues

### Java version mismatch (`Unsupported class file major version` or Maven compile fail)
- **Symptom:** `.\mvnw.cmd` fails with `release version 21 not supported`.
- **Diagnosis:** Run `java -version`.
- **Fix:** Install Eclipse Temurin / JDK 21 and point `JAVA_HOME` to the JDK 21 directory.
- **Verification:** `java -version` prints `21.x` and `.\mvnw.cmd -v` prints Java 21.

### `Permission denied: ./mvnw` (macOS / Linux)
- **Fix:** Run `chmod +x backend/mvnw` once after cloning.

### Port `8080` already occupied
- **Symptom:** `Web server failed to start. Port 8080 was already in use.`
- **Diagnosis:** Windows: `Get-NetTCPConnection -LocalPort 8080`; macOS/Linux: `lsof -i :8080`.
- **Fix:** Terminate the existing Java process or pass `PORT=8081` (and matching `VITE_API_PROXY_TARGET=http://localhost:8081` in `frontend`).

### `503 Service Unavailable`: `AI provider API key is not configured`
- **Symptom:** `/api/health` returns `UP`, but **Analyze Request** fails immediately with `503`.
- **Likely Cause:** `GEMINI_API_KEY` was not set in the shell where Spring Boot launched, or was only written inside a `.env` file without exporting it.
- **Fix:** Export `GEMINI_API_KEY` directly in the terminal before `./mvnw spring-boot:run` (or pass `$env:GEMINI_API_KEY="..."` in PowerShell). Never pass `"GEMINI_API_KEY=..."` literally inside the value itself.

### `502 Bad Gateway`: `AI provider authentication failed` or `model unavailable`
- **Fix:** Verify the key works at https://aistudio.google.com/apikey, ensure no surrounding quotes/whitespace exist in the exported key, and check `GEMINI_MODEL` (`gemini-3.5-flash-lite` default).

### `429 Too Many Requests` or `504 Gateway Timeout`
- **Likely Cause:** Exceeded Gemini free-tier rate limits, hit `ANALYSIS_RATE_LIMIT_PER_MINUTE` (`20`), or exceeded `AI_TIMEOUT_SECONDS` (`45s`).
- **Fix:** Wait 30–60s and click **Retry analysis** (your client request text stays intact in the editor). Adjust `AI_TIMEOUT_SECONDS` upward locally if needed.

### `503`: `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY must be configured`
- **Symptom:** Saving a Jira Cloud or Linear token fails.
- **Fix:** Export a 32-byte Base64 string or strong passphrase as `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` in the backend environment and restart Spring Boot.

### Jira / Linear connection error or SSRF block (`400` / `502`)
- **Fix:** Ensure Jira Cloud `siteUrl` begins with `https://` and uses your public Atlassian domain (`https://team.atlassian.net` — localhost/private IPs are intentionally rejected). Ensure Jira uses your Atlassian **account email + API token**, and Linear uses a valid personal API key (`https://api.linear.app/graphql`).

---

## 3. Production Deployment Issues (Render & Vercel)

### First production request fails or hangs for ~30–50 seconds
- **Likely Cause:** Render free-tier Web Service cold start after idle sleep.
- **Fix:** Wait ~45 seconds for Render container boot, verify `/api/health` returns `UP`, then retry in the app. Also note any previous in-memory review links or sessions from before sleep were cleared on restart.

### Vercel login sets no persistent session (subsequent requests return `401`)
- **Diagnosis:** Check DevTools Network tab for `/api/auth/me`. Ensure API calls go to `https://brief-ready-gray.vercel.app/api/...` (same-origin proxy), NOT directly to `onrender.com`, and verify `SESSION_COOKIE_SECURE=true` and `TRUST_FORWARDED_HEADERS=true` on Render.

### Opening `/review/<token>` returns Vercel `404: NOT_FOUND`
- **Fix:** Ensure Vercel **Root Directory** is `frontend` so [`frontend/vercel.json`](../frontend/vercel.json)'s `"/((?!api/).*)" -> "/index.html"` SPA fallback rule applies.
