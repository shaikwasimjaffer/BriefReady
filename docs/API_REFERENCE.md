# BriefReady API Reference

All endpoints are served under `/api/**`. In local development Vite proxies `/api/*` to `http://localhost:8080`, and in production Vercel rewrites `/api/(.*)` to `https://briefready-3zpb.onrender.com/api/$1`.

## Authentication, Sessions & CSRF Overview

- **Session Cookie:** Authenticated endpoints rely on an `HttpOnly` session cookie named `BRIEFREADY_SESSION` (`SameSite=Lax` default, `Secure=false` locally / `true` in HTTPS production).
- **CSRF Protection (`X-XSRF-TOKEN`):** Spring Security issues `XSRF-TOKEN` cookie (`GET /api/auth/csrf` or `/api/auth/me`). Mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`) require header `X-XSRF-TOKEN` matching the cookie, **except** stateless/public endpoints configured in `SecurityConfig`:
  - `POST /api/analysis`
  - `POST /api/requirements/verify`
  - `POST /api/public/reviews/**`
- **Standard Error Shape (`ApiErrorResponse`):**
  ```json
  {
    "timestamp": "2026-12-13T08:00:00Z",
    "status": 400,
    "error": "Bad Request",
    "message": "Request validation failed.",
    "fieldErrors": [{ "field": "title", "message": "Project title is required." }]
  }
  ```

---

## 1. Health

### `GET /api/health`
- **Auth:** Public (`permitAll`)
- **Purpose:** Verify backend service availability (used by Render health checks and local startup verification).
- **Response (`200 OK`):**
  ```json
  {
    "service": "BriefReady API",
    "status": "UP"
  }
  ```

---

## 2. Core Analysis & Source Verification

### `POST /api/analysis`
- **Auth / CSRF:** Public, CSRF-exempt. Rate-limited per client IP (`20/min` default) and bounded by server concurrency semaphore (`4` concurrent default).
- **Request Body (`AnalysisRequest`):**
  - `rawText` (string, required, non-blank, max 10,000 chars)
  - `projectType` (`AUTO_DETECT` | `WEBSITE_WEB_APP` | `MOBILE_APP` | `API_BACKEND_SERVICE`, optional)
  ```json
  {
    "rawText": "Build a modern booking website quickly for our dental clinic.",
    "projectType": "AUTO_DETECT"
  }
  ```
- **Response (`200 OK`):** `AnalysisResponse` containing `originalRequest`, `resolvedProjectType`, `projectTypeConfidence`, `projectTypeRationale`, `executiveSummary`, `requirements` (with `sourceEvidence` `{ sourceQuote, sourceStart, sourceEnd, verificationStatus }`), `counts`, `vagueExpressions`, `missingInformationChecklist`, `clarificationQuestions`, `brief` (15 fields), `deliverablesChecklist`, and `humanReviewNotice`.
- **Error Responses:** `400` validation error; `429` traffic/quota limit; `502` Gemini auth/model/malformed-output failure; `503` missing `GEMINI_API_KEY`; `504` AI timeout (`AI_TIMEOUT_SECONDS`).

### `POST /api/requirements/verify`
- **Auth / CSRF:** Public, CSRF-exempt.
- **Purpose:** Runs deterministic `SourceIntegrityGateService` verification on edited requirement payloads against `originalRequest`.
- **Request Body (`RequirementVerificationRequest`):** `{ "projectRequest": { ... }, "requirements": [ ... ] }`
- **Response (`200 OK`):** `RequirementVerificationResponse` with recomputed `sourceStart`/`sourceEnd` offsets, `verificationStatus`, and recalculated `RequirementCounts`.

---

## 3. Authentication & Judge Demo Sandbox

### `GET /api/auth/csrf`
- **Auth:** Public. Forces issuance of the `XSRF-TOKEN` cookie and returns `{ "headerName": "X-XSRF-TOKEN", "token": "..." }`.

### `GET /api/auth/me`
- **Auth:** Public. Returns `{ "authenticated": true, "user": { "id", "email", "name", "demo", "role" } }` when signed in, or `{ "authenticated": false, "user": null }`.

### `GET /api/auth/demo-config`
- **Auth:** Public. Returns public Judge Demo sandbox visibility and sandbox credentials when enabled (`app.demo.enabled=true`).

### `POST /api/auth/register`
- **Auth / CSRF:** Public, requires `X-XSRF-TOKEN`. Rate-limited (`15/min` per IP).
- **Request (`RegisterRequest`):** `name` (max 120), `email` (valid email, max 255), `password` (8–128 chars).
- **Response (`201 Created`):** `AuthMeResponse` + `Set-Cookie: BRIEFREADY_SESSION=...`. Side effect: stores user with `BCryptPasswordEncoder(10)` hash in `InMemoryBriefReadyStore`.

### `POST /api/auth/login`
- **Auth / CSRF:** Public, requires `X-XSRF-TOKEN`. Rate-limited (`15/min` per IP).
- **Request (`LoginRequest`):** `{ "email": "user@example.com", "password": "your-password" }`
- **Response (`200 OK`):** `AuthMeResponse` + session cookie; `401` on invalid credentials.

### `POST /api/auth/demo-login`
- **Auth / CSRF:** Public, requires `X-XSRF-TOKEN`. Rate-limited (`15/min` per IP).
- **Purpose:** Legacy programmatic shortcut that authenticates as the restricted seeded Judge Demo user (`Judge Demo Reviewer`). The browser UI does not call this endpoint; **Try Judge Demo** shows the credentials and uses the standard `/api/auth/login` flow only after an explicit submit.

### `POST /api/auth/demo-reset`
- **Auth / CSRF:** Authenticated demo user + `X-XSRF-TOKEN`.
- **Purpose:** Deletes and re-seeds only the Judge Demo user's showcase projects and sample review links (`reset: true`).

### `POST /api/auth/logout`
- **Auth / CSRF:** Authenticated + `X-XSRF-TOKEN`. Invalidates server session and clears security context (`{ "authenticated": false }`).

---

## 4. Projects & Immutable Versions

*All endpoints below require an authenticated session (`401` if unauthenticated) and `X-XSRF-TOKEN` for mutations (`403` if missing/invalid).* Ownership is verified against `user.getUserId()`.

| Method | Path | Purpose | Side Effects / Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects` | List user's projects ordered by update time | Merged on frontend with IndexedDB cache |
| `POST` | `/api/projects` | Create project + initial immutable version `v1` | Expects `CreateProjectRequest` (`title`, `initialPayload`, optional `clientName`, `description`, `projectType`, `changeSummary`); returns `201 Created` |
| `PUT` | `/api/projects/{projectId}/sync` | Rehydrate a browser IndexedDB project into backend memory after server restart | Idempotent if project already exists for same owner; returns `404` if ID owned by another user |
| `GET` | `/api/projects/{projectId}` | Fetch `ProjectDetailResponse` (`project`, `currentVersion`, `versions`) | Frontend auto-resyncs via `/sync` if backend returns `404` and IndexedDB holds snapshot |
| `PATCH` | `/api/projects/{projectId}` | Update `title`, `clientName`, `description`, `status` (`ACTIVE`/`DRAFT`/`ARCHIVED`) | Expects `UpdateProjectMetaRequest` |
| `DELETE` | `/api/projects/{projectId}` | Delete project, versions, review links, and export mappings | Returns `{ "deleted": true, "projectId": "..." }` |
| `POST` | `/api/projects/{projectId}/versions` | Save workspace state as next immutable version `vN` | Computes `SHA-256`; skips creation and returns `duplicateSkipped: true` if identical to current version |
| `GET` | `/api/projects/{projectId}/versions/{versionNumber}` | Fetch immutable version snapshot detail | Returns `ProjectVersionDetailDto` |
| `POST` | `/api/projects/{projectId}/versions/{versionNumber}/restore` | Non-destructively copy an older version as new latest version `v(N+1)` | Preserves full history |
| `GET` | `/api/projects/{projectId}/versions/compare?left=1&right=2` | Diff two versions (added/removed/reclassified reqs, brief diffs, question/deliverable deltas) | Query params `left` & `right` required ints (`400` if invalid) |

---

## 5. Developer Client Collaboration Controls

*All endpoints require authentication + ownership verification; mutations require `X-XSRF-TOKEN`.*

| Method | Path | Purpose | Request / Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reviews/dashboard` | Summary of open links, approvals, change requests & comment counts across owner's projects | Returns `DeveloperReviewDashboardResponse` |
| `GET` | `/api/reviews/projects/{projectId}` | List share links created for `{projectId}` | Returns `List<ClientReviewSummaryDto>` |
| `POST` | `/api/reviews/projects/{projectId}` | Generate new 256-bit secret share link | `CreateClientReviewRequest` (`label`, `expiresInDays` 1–365, `allowComments`, `allowRequirementDecisions`, `allowQuestionAnswers`, `showInternalNotes`); returns raw `shareToken` **once** (`201 Created`) |
| `GET` | `/api/reviews/{reviewId}` | Fetch full developer feedback detail (decisions, answers, comments) | Returns `DeveloperReviewDetailResponse` |
| `POST` | `/api/reviews/{reviewId}/revoke` | Immediately deactivate share link | Sets `revokedAt`; public link immediately rejects subsequent access |
| `POST` | `/api/reviews/{reviewId}/comments` | Post developer reply (`body` required) | Optional `requirementKey` / `questionId` linkage |

---

## 6. Public Client Review Portal (Token-Scoped)

*Unauthenticated endpoints (`/api/public/reviews/**`), CSRF-exempt, rate-limited per client IP, returning `Referrer-Policy: no-referrer` and `Cache-Control: no-store` headers.* Tokens are hashed with `SHA-256` before lookup. Returns `404` or `410`/`400` error details when invalid, expired, or revoked.

| Method | Path | Purpose | Request Body |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/public/reviews/{token}` | Fetch locked version snapshot for client review | None |
| `POST` | `/api/public/reviews/{token}/decisions` | Record `APPROVED`, `CHANGES_REQUESTED`, `REJECTED`, or `PENDING_REVIEW` | `{ "requirementKey": "req-0", "status": "APPROVED", "decisionNote": "...", "actorName": "Client Name" }` |
| `POST` | `/api/public/reviews/{token}/answers` | Submit client clarification answer (stored separately from verified quotes) | `{ "questionId": "q-0", "answerText": "...", "responderName": "Client Name" }` |
| `POST` | `/api/public/reviews/{token}/comments` | Append discussion thread comment | `{ "authorName": "Client Name", "body": "...", "requirementKey": null, "questionId": null }` |

---

## 7. Document Exports & PM Integrations

*All endpoints require authentication; mutations require `X-XSRF-TOKEN`.*

| Method | Path | Purpose | Notes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/projects/{projectId}/export/pdf?version={n}` | Download multi-page specification PDF | `Content-Type: application/pdf`, `Cache-Control: no-store`, safe `Content-Disposition` filename |
| `GET` | `/api/projects/{projectId}/export/docx?version={n}` | Download structured editable Word document | `Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document` |
| `GET` | `/api/integrations` | List user's saved Jira/Linear connections | Never returns encrypted blob or token; exposes masked `secretHint` only |
| `POST` | `/api/integrations` | Store encrypted Jira Cloud or Linear connection | `provider` (`JIRA`/`LINEAR`), `displayName`, `siteUrl` & `accountEmail` (for Jira), `apiToken`; returns `503` if `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` unset |
| `DELETE` | `/api/integrations/{connectionId}` | Remove saved connection | Returns `{ "deleted": true, "connectionId": "..." }` |
| `POST` | `/api/integrations/{connectionId}/test` | Test provider credentials live against Jira/Linear | Returns `ConnectionTestResponse` (`ok`, `accountIdentity`, `targetCount`, `message`) |
| `GET` | `/api/integrations/{connectionId}/targets` | List Jira projects (`key`, `name`) or Linear teams | Returns `List<IntegrationTargetDto>` |
| `GET` | `/api/projects/{projectId}/integrations/mappings` | List existing external issue mappings for `{projectId}` | Used to track exported issues and prevent duplicates |
| `POST` | `/api/projects/{projectId}/integrations/export` | Create Jira/Linear issues for selected requirements | Filters strictly for `CONFIRMED` + (`VERIFIED`, `POSITION_CORRECTED`, or human `reviewed`); skips duplicates cleanly |
