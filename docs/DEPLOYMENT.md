# BriefReady Deployment Guide (Render + Vercel, Zero Database)

BriefReady uses two existing hosting services:
- **Backend Web Service (Render):** `https://briefready-3zpb.onrender.com`
- **Frontend Static / Edge Rewrite Host (Vercel):** `https://brief-ready-gray.vercel.app/`

No PostgreSQL instance, Neon database, Flyway migration, or external Redis store is required.

> **Important:** Deploying changes to the configured production branch (`round3-final-build`) updates the live public URLs immediately. Do **not** merge into or deploy from `main` (which preserves the Round 2 baseline). Always distinguish **local verification** (`http://localhost:5173`) from **live production verification** (`https://brief-ready-gray.vercel.app/`).

---

## 1. Backend Deployment on Render

### Service Configuration (`backend/Dockerfile`)

- **Repository:** `https://github.com/shaikwasimjaffer/BriefReady`
- **Branch:** `round3-final-build`
- **Runtime / Environment:** Docker
- **Root Directory / Docker Build Context:** `backend`
- **Dockerfile Path:** `backend/Dockerfile` (relative to context: `Dockerfile`)
- **Port Binding:** Render injects `PORT` dynamically; `application.properties` binds `server.port=${PORT:8080}` (Dockerfile defaults `ENV PORT=8080`, Java 21 JRE runtime with `-XX:MaxRAMPercentage=70.0 -XX:+UseSerialGC`).
- **Health Check Path:** `/api/health` (returns HTTP `200` `{"service":"BriefReady API","status":"UP"}`).

### Required Render Environment Variables

Configure these keys directly in **Render -> Service -> Environment** (never commit secret values):

| Variable | Recommended Production Value | Notes |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | `<your-google-ai-studio-key>` | **Required.** Server-side Gemini access |
| `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` | `<32-byte-base64-random-key>` | **Required** for saving Jira/Linear tokens |
| `CORS_ALLOWED_ORIGINS` | `https://brief-ready-gray.vercel.app` | **Required.** Exact frontend origin (no trailing slash) |
| `SESSION_COOKIE_SECURE` | `true` | Marks `BRIEFREADY_SESSION` cookie Secure over HTTPS |
| `SESSION_COOKIE_SAME_SITE` | `lax` | Works seamlessly with same-origin Vercel `/api/*` rewrite |
| `TRUST_FORWARDED_HEADERS` | `true` | Allows `ClientIpResolver` to use Render proxy headers cleanly |
| `FORWARD_HEADERS_STRATEGY` | `framework` | Respects Render HTTPS termination (`X-Forwarded-Proto`) |
| `DEMO_ACCOUNT_ENABLED` | `true` | Enables public Judge Demo sandbox on startup |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Optional override matching verified default |

### Backend Deploy & Log Verification

1. Trigger a deploy of `round3-final-build` from the Render dashboard.
2. Confirm build logs finish `COPY --from=build /workspace/target/backend-0.0.1-SNAPSHOT.jar /app/app.jar`.
3. Confirm startup logs report `Started BackendApplication` without any database errors.
4. Check `GET https://briefready-3zpb.onrender.com/api/health` returns `200 OK` (`{"service":"BriefReady API","status":"UP"}`).

---

## 2. Frontend Deployment on Vercel

### Project Configuration (`frontend/vercel.json`)

- **Repository:** `https://github.com/shaikwasimjaffer/BriefReady`
- **Production Branch:** `round3-final-build`
- **Root Directory:** `frontend`
- **Framework Preset:** Vite
- **Build Command:** `npm run build` (uses `vite build`)
- **Output Directory:** `dist`

### API Proxy & SPA Routing (`frontend/vercel.json`)

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "https://briefready-3zpb.onrender.com/api/$1"
    },
    {
      "source": "/((?!api/).*)",
      "destination": "/index.html"
    }
  ]
}
```

- **Why Same-Origin Rewrites Matter:** Leaving `VITE_API_BASE_URL` unset/empty makes browser requests go to `https://brief-ready-gray.vercel.app/api/*`, which Vercel proxies directly to Render. This keeps `BRIEFREADY_SESSION` (`HttpOnly`) and `XSRF-TOKEN` cookies first-party across strict browsers (Safari/Firefox/incognito).
- **SPA Routes (`/review/:token`):** The catch-all rewrite ensures refreshing or directly opening share links (`/review/<token>`) loads React's `index.html`.
- **Frontend Environment Variables:** Do **not** configure `GEMINI_API_KEY`, encryption keys, or PM tokens on Vercel. Keep `VITE_API_BASE_URL` unset/empty.

---

## 3. Production Smoke Test vs. Local Testing

After deploying both services, verify on `https://brief-ready-gray.vercel.app/` (ideally in an incognito browser):
1. Homepage loads without console errors or blank screen.
2. Sample request analysis completes (note: Render free-tier instances may pause after inactivity and take ~30–60s for the initial cold-start request).
3. **Try Judge Demo** opens the credential dialog without creating a session. Use **Fill sign-in fields** and explicitly submit **Sign In**; then verify the cookie session persists across a browser reload (`F5`) and **My Projects** renders the saved browser workspaces (`IndexedDB`).
4. **Export / PM** generates real downloadable `.pdf` and `.docx` files through the Vercel `/api/*` rewrite.
5. **Share Review** creates a link whose `/review/:token` URL loads in a separate private browser session without login.

---

## 4. Rollback Procedure

- **Vercel:** In **Vercel -> Deployments**, locate the previous healthy production deployment, open its menu (`...`), and select **Promote to Production** for instant rollback.
- **Render:** In **Render -> Events / Deploys**, select the previous passing deploy commit on `round3-final-build` (or revert branch pointer cleanly) and click **Rollback to this deploy** / **Clear build cache & deploy**.
- Note: Because backend collaboration state lives in process memory, any Render redeploy or rollback clears active review links and ephemeral sessions, while user-saved workspaces persist safely in browser IndexedDB.
