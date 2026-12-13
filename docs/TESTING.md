# BriefReady Testing Guide

This guide documents how to run all automated verification checks across the BriefReady backend and frontend, what each suite verifies, and where live external verification boundaries lie.

---

## 1. Backend Verification (`backend/`)

BriefReady uses Maven Surefire with JUnit 5, Spring WebMvcTest (`MockMvc`), Spring Security test support, and Mockito. All backend tests run **without any PostgreSQL database or external API key**.

**Windows (PowerShell):**

```powershell
cd backend
.\mvnw.cmd test
```

**macOS / Linux:**

```bash
cd backend
chmod +x mvnw
./mvnw test
```

### Full Build & JAR Packaging

```bash
./mvnw clean package
```

### What Backend Suites Cover

- **`BackendApplicationTests`:** Verifies full Spring Boot `4.2.0` context initialization in database-free mode.
- **`AnalysisControllerTest` & `RequirementVerificationControllerTest`:** Validate DTO constraints (`@Valid`), error JSON shapes (`GlobalExceptionHandler`), concurrency/rate limits, and `/api/requirements/verify`.
- **`Round3IntegrationTest`:** Exercises registration, login, Judge Demo sandbox seeding, CSRF enforcement, ownership checks, project creation/versioning/comparison/restore, review link tokens/approvals/revocation, real Apache PDFBox `.pdf` & Apache POI `.docx` byte generation, and encrypted integration workflows.
- **`SourceIntegrityGateServiceTest`, `MissingInformationChecklistServiceTest`, `QuestionPrioritisationServiceTest`, `BriefAssemblyServiceTest`, `RequirementAnalysisServiceTest`:** Unit-verify deterministic UTF-16 offset verification, canonical checklists, impact scoring, and brief synchronization.
- **`SpringAiGeminiExtractorTest`:** Uses mocked `ChatClient` to test JSON prompt isolation (`"untrustedClientRequest"`), secret redaction, timeout cancellation (`504`), quota (`429`), model (`404`), auth (`502`), lenient malformed-JSON recovery, and single strict-JSON retry.
- **`AnalysisTrafficGuardTest` & `HttpPmProviderClientTest`:** Verify sliding-window rate limits, semaphore concurrency limits, and Jira SSRF URL validation (`https://` enforcement, private/loopback IP blocking).

---

## 2. Frontend Verification (`frontend/`)

Run all frontend checks from `BriefReady/frontend/` (`package.json` scripts):

```bash
npm ci              # Install exact locked dependencies
npm run lint        # Run ESLint 10 rules across src/
npm test            # Execute Vitest 5 test suites in jsdom
npm run build       # Produce production bundle under dist/
```

### What Frontend Suites Cover

- **`App.test.jsx`:** Full analysis rendering, quote inspection/highlight, inline editing review flags, brief synchronization (`staleBriefFields`), deliverables toggles, clipboard Markdown formatting (`Copied!`), and confirmation reset dialogs.
- **`Round3Workspace.test.jsx`:** Judge Demo flow, Projects dashboard, Version History UI, Export/PM modal encrypted connection save flow (mocked `fetch`), inline empty-title rename rejection, and `WorkspaceHeader` double-click protection while saving.
- **Note on `indexedDB` in `jsdom`:** Because `jsdom` does not bundle a native `window.indexedDB` implementation, Vitest runs exercise `projectIndexedDb.js`'s graceful fallback. Real browser IndexedDB storage transactions are tested end-to-end with Chromium via Playwright.

---

## 3. Browser End-to-End Verification (Playwright)

To run end-to-end verification in a real browser against running local servers:

1. Start the backend (`backend/` on `:8080`) with a valid `GEMINI_API_KEY` and `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY`.
2. Start the frontend (`frontend/` `npm run dev` on `:5173`).
3. Ensure Python `playwright` (`pip install playwright` + `playwright install chromium`) is available if running browser automation scripts.

Recent local Playwright runs (`docs/FINAL_TEST_RESULTS.md`) verified:
- Responsive rendering across `1440x900`, `1366x768`, `1024x768`, `768x1024`, `430x932`, `390x844`, `360x800`, and `200%` zoom (`0px` overflow).
- Live Gemini extraction + network failure abort/retry recovery.
- Browser-profile IndexedDB persistence across `page.reload()`.
- Cross-browser-context Client Review Portal feedback and revocation denial.
- Actual binary `%PDF` and `.docx` downloads (`word/document.xml` inspection).

---

## 4. What Tests Prove vs. Do Not Prove

| Check | Proves | Does **Not** Prove |
| :--- | :--- | :--- |
| Maven Surefire (`.\mvnw.cmd test`) | Java compilation, validation, security rules, PDF/DOCX builders, SSRF checks, mocked AI & mocked PM logic | Live Google Gemini quota availability or live external Jira/Linear tenant permissions |
| Vitest (`npm test`) | React rendering, state sync, validation UI, mocked API flows | Real Chromium CSS layout or native IndexedDB transaction commits |
| Playwright against `localhost` + `GEMINI_API_KEY` | Full local frontend <-> Vite proxy <-> Spring Boot <-> Gemini <-> IndexedDB <-> binary export workflows | External live Jira/Linear SaaS issue creation (unless real Jira/Linear credentials are provided); Render/Vercel cloud proxy behavior |

---

## 5. Interpreting Common Test Failures

- **`503 Service Unavailable` during live E2E `/api/analysis`:** Backend started without `GEMINI_API_KEY` exported in its environment.
- **`eslint` `preserve-caught-error` or `react-hooks/set-state-in-effect`:** Ensure `catch (err)` passes `{ cause: err }` when throwing wrapped errors and avoid synchronous `setState` directly inside `useEffect` bodies.
- **`npm ci` fails with lockfile mismatch:** Ensure Node.js 20+ is installed and run `npm install` only if you intentionally modified `package.json`.
