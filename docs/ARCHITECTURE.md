# BriefReady System Architecture

BriefReady separates **browser-local persistent project workspaces** (IndexedDB) from a **stateless/in-memory Spring Boot REST API**, keeping deployment lightweight without PostgreSQL, Flyway, or external session databases.

---

## 1. High-Level Architecture

```mermaid
flowchart TD
    User["User Browser / Client Reviewer"] --> Frontend["React 19 + Vite 8 + Tailwind CSS 4 SPA"]

    Frontend <-->|"Persistent per browser profile"| IDB["IndexedDB (briefready_workspaces_v1)<br/>Projects & Version Snapshots"]
    Frontend -->|"Same-origin /api/* requests<br/>(Vite Dev Proxy or Vercel Rewrite)"| Proxy["Vite Proxy / Vercel Rewrites"]

    Proxy --> API["Spring Boot 4.2.0 Backend (Java 21)"]
    API --> Security["Spring Security<br/>BRIEFREADY_SESSION + X-XSRF-TOKEN + TrafficGuard"]

    Security --> Analysis["RequirementAnalysisService"]
    Analysis --> Gemini["Spring AI 2.0 + Google Gemini<br/>(JSON Isolation + Sanitization/Retry)"]
    Analysis --> Integrity["SourceIntegrityGateService<br/>(Deterministic UTF-16 Offsets)"]
    Analysis --> Gaps["MissingInformationChecklistService<br/>& QuestionPrioritisationService"]
    Analysis --> Brief["BriefAssemblyService<br/>(15-Section Brief & Deliverables)"]

    Security --> Store["InMemoryBriefReadyStore<br/>(Capacity-Bounded Thread-Safe Maps)"]
    Store --> Workspaces["ProjectWorkspaceService<br/>(v1..vN, SHA-256 Dedupe, Diff Compare)"]
    Store --> Collab["ClientCollaborationService<br/>(SHA-256 Token Hashes, Approvals, Q&A, Comments)"]
    Store --> Exports["DocumentExportService<br/>(Apache PDFBox 3.0.4 & Apache POI 5.4.0)"]
    Store --> Vault["IntegrationService + AES-256-GCM Vault<br/>(HttpPmProviderClient + SSRF Checks)"]

    Vault --> Jira["Jira Cloud REST API v3"]
    Vault --> Linear["Linear GraphQL API"]
```

---

## 2. Responsibilities & Boundaries

| Component | Location | Responsibility |
| :--- | :--- | :--- |
| **Browser Workspace Cache** | `frontend/src/utils/projectIndexedDb.js` | Persists saved projects, current versions, and version detail payloads scoped by user identity (`user:<email>` / `anonymous`). Rejects loudly on IndexedDB transaction errors (`QuotaExceededError`). |
| **API & Proxy Transport** | `frontend/src/api/httpClient.js`, `vite.config.js`, `vercel.json` | Sends credentialed same-origin `/api/*` requests, fetches `XSRF-TOKEN`, enforces `AbortController` timeouts (`25s` standard / `60s` analysis), and triggers `ensureProjectSynced` resync whenever backend RAM lacks an IndexedDB-saved project (`404`). |
| **Security & Traffic Layer** | `SecurityConfig.java`, `AnalysisTrafficGuard.java`, `ClientIpResolver.java` | Enforces BCrypt authentication, `BRIEFREADY_SESSION` HttpOnly cookie, SPA CSRF (`X-XSRF-TOKEN`), public-review `Referrer-Policy: no-referrer`, and bounded sliding-window rate limits + concurrent AI semaphore (`4` concurrent default). |
| **In-Memory Store** | `InMemoryBriefReadyStore.java` | Capacity-bounded LRU synchronized maps (`MAX_USERS=200`, `MAX_PROJECTS=500`, `MAX_VERSIONS=2500`, `MAX_REVIEWS=500`, `MAX_CONNECTIONS=200`, `MAX_MAPPINGS=2000`) with non-demo eviction protection and `DemoWorkspaceSeeder` re-initialization on startup. |

---

## 3. Requirement Analysis Lifecycle

```mermaid
sequenceDiagram
    actor User
    participant UI as RequestForm / Workspace (React)
    participant API as AnalysisController & TrafficGuard
    participant AI as SpringAiGeminiExtractor (Gemini)
    participant Gate as SourceIntegrityGateService
    participant Assemble as MissingCheck / QuestionRank / BriefAssembly

    User->>UI: Enter raw client text + category (up to 10,000 chars)
    UI->>API: POST /api/analysis (60s client timeout)
    API->>API: Validate DTO + acquire rate/concurrency permit
    API->>AI: Serialize {"untrustedClientRequest": ...} JSON payload
    AI->>AI: Call Gemini (45s timeout) -> strict parse -> lenient JSON / 1 retry
    AI-->>API: Candidate requirements, vague phrases, draft brief
    API->>Gate: Compute & verify exact UTF-16 sourceStart..sourceEnd
    Gate-->>API: VERIFIED / POSITION_CORRECTED / UNVERIFIED / NOT_APPLICABLE
    API->>Assemble: Build project-type missing checklist, ranked questions, deliverables & 15-section brief
    Assemble-->>UI: Return AnalysisResponse JSON
    UI-->>User: Render summary, inspectable quote spans & synchronized editor
```

---

## 4. Client Collaboration & Public Review Lifecycle

```mermaid
sequenceDiagram
    actor Owner as Project Owner (Authenticated)
    actor Client as External Client (No Login Required)
    participant Collab as ClientCollaborationService
    participant Store as InMemoryBriefReadyStore

    Owner->>Collab: POST /api/reviews/projects/{projectId} (with X-XSRF-TOKEN)
    Note over Collab: Auto-syncs project from IndexedDB first if backend restarted (404 -> PUT /sync)
    Collab->>Store: Store 256-bit token SHA-256 hash + version snapshot + permissions + expiry
    Collab-->>Owner: Return raw token once inside sharePath (/review/{token})
    Owner-->>Client: Share /review/{token} URL

    Client->>Collab: GET /api/public/reviews/{token}
    Collab-->>Client: Return active snapshot + Referrer-Policy: no-referrer
    Client->>Collab: POST .../decisions, .../answers, .../comments
    Note over Collab: Client answers stored separately; verified quotes remain immutable
    Collab->>Store: Persist feedback linked to review ID
    Owner->>Collab: GET /api/reviews/dashboard or POST /api/reviews/{id}/revoke
    Collab-->>Client: Subsequent public requests rejected as revoked/unavailable
```

---

## 5. PDF/DOCX Export & PM Integration Pipeline

```mermaid
flowchart LR
    Action["User clicks Export PDF / DOCX or Export to Tracker"] --> Check{"Project in Backend RAM?"}
    Check -->|"Yes"| Route["Proceed to Export / Integration Service"]
    Check -->|"No (404 after restart)"| Sync["PUT /api/projects/{id}/sync from IndexedDB"] --> Route

    Route -->|"GET /export/pdf"| PDF["Apache PDFBox 3.0.4<br/>Multi-page spec stream"]
    Route -->|"GET /export/docx"| DOCX["Apache POI 5.4.0<br/>Structured XWPF document"]

    Route -->|"POST /integrations"| Vault["IntegrationCryptoService<br/>AES-256-GCM random 12B IV"]
    Route -->|"POST /integrations/export"| Filter{"Requirement CONFIRMED & Verified/Reviewed?"}
    Filter -->|"No"| Skip["SKIPPED_UNCONFIRMED"]
    Filter -->|"Already mapped"| Dedupe["ALREADY_EXPORTED"]
    Filter -->|"Eligible"| SSRF["HttpPmProviderClient<br/>HTTPS + Private/Loopback IP Guard"]
    SSRF --> Tracker["Create Jira Cloud Issue / Linear Issue"] --> Map["Save ExternalIssueMappingEntity"]
```
