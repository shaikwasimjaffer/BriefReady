# BriefReady — Round 3 Initial Repository & Architecture Audit

- **Event:** CodeCrafters India 2026 National Hackathon (Round 3 — The Final Build)
- **Team / Participant:** SoloCoder (`Shaik Wasim Jaffer`, Solo Participant)
- **Round 2 Pushed Release Baseline (`main` HEAD):** `b2ed33795c201ebeab72213e2513fcc0ec2b056e` (`Finalize Round 2 frontend UI polish, confirmation dialogs, and deployment README`)
- **Round 3 Working Branch:** `round3-final-build` (preserving `main` history intact at `b2ed337`)
- **Pre-Existing Uncommitted Local Baseline Preserved:** Round 2 UI/UX audit enhancements (`UX-01`..`UX-06`: `SemanticCategory` isolation, mobile-website vs native-app disambiguation, `AutoResizeTextarea.jsx`, non-blocking accessible workspace refinements) and `docs/BriefReady_CodeCrafters_Round2_Build_Report.{docx,pdf}`. A safety backup diff was also captured externally prior to committing cleanly on `round3-final-build`.

## 1. Baseline Verification Results (Observed Prior to Round 3 Changes)

- **Backend (`./mvnw.cmd test`):** `56` tests run, `0` failures, `0` errors, `0` skipped (`BUILD SUCCESS`).
  - Covers `BackendApplicationTests` (1), `AnalysisControllerTest` (7), `RequirementVerificationControllerTest` (5), `AnalysisTrafficGuardTest` (1), `BriefAssemblyServiceTest` (6), `MissingInformationChecklistServiceTest` (9), `QuestionPrioritisationServiceTest` (5), `RequirementAnalysisServiceTest` (7), `SourceIntegrityGateServiceTest` (12), `SpringAiGeminiExtractorTest` (5). *(Wait: exact sum = 56 per Surefire summary.)*
- **Frontend Lint (`npm run lint`):** Exit `0` (`eslint .`).
- **Frontend Unit/UI Tests (`npm test`):** `1` file (`src/App.test.jsx`), `9` tests passed (`vitest run`).
- **Frontend Production Build (`npm run build`):** Succeeded (`dist/assets/index-*.js` and `dist/assets/index-*.css`).
- **Environment & Tooling:**
  - Java `21.0.12.1` (Temurin), Maven Wrapper (`mvnw.cmd`), Node `v22.23.2`, npm `10.9.8`.
  - Docker Engine `29.8.1` + Docker Compose `v5.5.1` running locally for PostgreSQL 16 integration and verification.

## 2. Architecture & Security Findings Going Into Round 3

1. **No Persistence / Identity Yet (Round 3 Improvement 1 Target):**
   - Current backend uses stateless controllers (`/api/analysis`, `/api/requirements/verify`, `/api/health`) and frontend holds everything in volatile React state.
   - Needs PostgreSQL 16 + Flyway schema migrations, Spring Security session-cookie authentication (`HttpOnly`, `SameSite`, CSRF), BCrypt password hashing, login rate limiting, same-origin API proxy (`vite.config.js` in dev + `vercel.json` rewrites in Vercel production) so cookies work reliably across origins without `localStorage` auth shortcuts, plus multi-project CRUD and immutable `ProjectVersion` snapshots/compare/restore.
2. **Client Review & Approval Absent (Round 3 Improvement 2 Target):**
   - Needs cryptographically random >=256-bit share links stored as SHA-256 hashes at rest (`ClientReview`), configurable expiry/revocation/visibility, unauthenticated `/review/{token}` route with `Referrer-Policy: no-referrer` and `Cache-Control: no-store`, version-linked requirement decisions (`Pending Review`, `Approved`, `Changes Requested`, `Rejected`), separate clarification question answers (never overwriting client quotes), chronological comment thread, and a database-backed Developer Client Review Dashboard.
3. **Export & PM Integrations Limited to Clipboard Markdown (Round 3 Improvement 3 Target):**
   - Needs genuine Apache PDFBox multi-page PDF export, Apache POI `.docx` editable brief export, AES-256-GCM encrypted integration credentials (`INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`), real Atlassian Jira Cloud REST v3 integration, real Linear GraphQL integration, selective confirmed/verified requirement export, and duplicate-prevention via `ExternalIssueMapping`.
4. **Known Round 2 Reliability & Logic Defects to Harden:**
   - **IP / Rate-Limit Guard (`AnalysisTrafficGuard.java` + `AnalysisController.java`):** `requestTimestampsByClient` (`ConcurrentHashMap`) has no expiry eviction and `AnalysisController` trusts `X-Forwarded-For` unconditionally even when not behind a configured trusted proxy. Replace with bounded/evicting IP tracking, trusted-proxy handling (`server.forward-headers-strategy` or configurable proxy trust), and separate login attempt rate limiting.
   - **Timeline & Core Scope Question Prioritisation (`QuestionPrioritisationService.java`):** Review scoring for short vague prompts (`"Build a modern website quickly."`) where `isStandaloneTimelineQuestion` can collapse important scope/timeline ambiguity or leave priority calibration unbalanced across `HIGH`/`MEDIUM`/`LOW`.
   - **Credentials Hygiene:** Root `apikey.txt` exists locally and is gitignored (`apikey.txt` in `.gitignore`); must remain untracked and excluded from all commits, logs, screenshots, and exports.

## 3. Round 3 Phased Implementation Plan

- **Phase 1:** PostgreSQL 16 (`docker-compose.yml`), Flyway migrations (`V1`+), Spring Security cookie/CSRF auth (`/api/auth/*`), seeded Judge Demo sandbox account (`DEMO_ACCOUNT_*` + reset).
- **Phase 2:** Multi-project workspace CRUD, analysis + human edits persistence, duplicate-version suppression, immutable version history, compare, restore, and React workspace + dashboard integration.
- **Phase 3:** Client review share links, unauthenticated `/review/{token}` UI, requirement approval/changes/rejection tied to version, clarification answers, comments, Developer Client Review Dashboard.
- **Phase 4:** Server PDF (PDFBox) & DOCX (Apache POI) export endpoints + AES-256-GCM credential vault + Jira Cloud REST + Linear GraphQL clients + integration management & selective export UI.
- **Phase 5:** Round 2 defect fixes (`QuestionPrioritisationService`, `AnalysisTrafficGuard`), full PostgreSQL migration & integration tests, frontend Vitest expansion, Playwright live E2E + responsive + security checks.
- **Phase 6:** Updated `README.md`, API documentation, `.env.example` templates, architecture diagram, and final `docs/BriefReady_CodeCrafters_Round3_Final_Report.{docx,pdf}`.
