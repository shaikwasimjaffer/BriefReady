BriefReady
Turn informal client requests into evidence-grounded project briefs.

BriefReady helps freelancers, independent developers, and small software teams review incomplete or ambiguous project requests before committing to a scope. It uses Google Gemini through Spring AI to extract requirements, while a Java backend independently checks quoted evidence against the original request.
Project status: Round 2 MVP implementation. The backend, Gemini integration, and frontend have been implemented. The latest development report records passing automated tests and six live Gemini API test cases. Browser-based acceptance testing and public deployment are still pending; see Current status and limitations.

Table of contents
- What BriefReady does
- How it works
- Core capabilities
- Technology stack
- Architecture
- Getting started
- Configuration
- Running the application
- API endpoints
- Testing
- Security and privacy
- Current status and limitations
- Project scope
- Roadmap
- Repository
What BriefReady does
Early-stage software project requests often arrive as short messages or emails. They may describe a broad goal without defining pages, workflows, user roles, technical constraints, responsibilities, deadlines, or acceptance criteria.

BriefReady analyses one client request and prepares a structured starting point for clarification. It is an assistant for requirements review, not a replacement for discussion or approval between a developer and a client.
How it works
1. Submit a request. Paste the original client message and choose a project type, or use automatic detection.
2. Extract requirements. Gemini identifies the stated goals, features, deliverables, constraints, dates, and responsibilities.
3. Classify findings. Requirements are grouped as Confirmed, Unclear, or Missing.
4. Check evidence. The Java backend checks extracted quotations and character positions against the exact original request.
5. Find relevant gaps. A bounded checklist identifies project-type-specific information that may need clarification.
6. Prioritise questions. Clarification questions are ranked High, Medium, or Low based on their impact.
7. Prepare a draft brief. BriefReady assembles an editable brief and deliverables checklist. Unresolved information remains marked To be confirmed.
8. Review and copy. The developer can edit the generated material and copy the brief, requirements, questions, deliverables, or full analysis.
Core capabilities
- Preserve and display the original client request.
- AI-assisted extraction using Google Gemini through Spring AI.
- Confirmed, Unclear, and Missing requirement classifications.
- Vague-expression detection with explanations.
- Source quotations and deterministic server-side verification.
- Zero-based source offsets with an exclusive end position.
- Explicit unverified warnings when evidence cannot be validated.
- Project-type-specific missing-information checks for:
  - Website / Web Application
  - Mobile Application
  - API / Backend Service
- High, Medium, and Low clarification-question prioritisation.
- Editable project brief with unresolved fields marked To be confirmed.
- Editable deliverables checklist.
- Copy actions for requirements, questions, deliverables, brief, and full analysis.
- Stateless operation without a persistent project database or user accounts.
Technology stack
Layer	Technology
Frontend	React, JavaScript, Vite
Styling	Tailwind CSS v4
Icons	Lucide React
Backend	Java 21, Spring Boot
AI integration	Spring AI with Google Gemini Developer API
API	Spring Boot REST endpoints with JSON requests and responses
Validation	Jakarta Bean Validation and backend validation services
Tests	JUnit, Spring Boot test support, Vitest, Testing Library
Build tools	Maven Wrapper, npm, Vite


The implementation report records Spring Boot 4.2.0, Spring AI 2.0.0, React 19.3.1, and Vite 8.4.0. Check the project build files for the exact dependency versions currently in the repository.
Architecture
Browser
  React + Tailwind CSS
        |
        | HTTP / JSON
        v
Spring Boot REST API
        |
        +--> Request validation
        |
        +--> Spring AI --> Google Gemini
        |                    |
        |<--- Structured extraction result
        |
        +--> DTO/schema validation
        |
        +--> Source Integrity Gate
        |
        +--> Project-type missing-information checks
        |
        +--> Clarification-question prioritisation
        |
        +--> Editable brief and deliverables assembly
        |
        v
Validated JSON response to React
The backend owns AI orchestration, request validation, evidence verification, project-specific checks, question prioritisation, and brief assembly. The frontend owns presentation, user interaction, local editing state, checklist interaction, and copy actions.

No persistent database is used in the MVP.
Getting started
Prerequisites
Install or have access to:
- Java 21
- Node.js and npm
- Git
- A Google Gemini API key from Google AI Studio
Maven does not need to be installed globally. Use the Maven Wrapper included in the backend project.
Clone the repository
git clone https://github.com/shaikwasimjaffer/BriefReady.git
cd BriefReady
Install frontend dependencies
cd frontend
npm install
cd ..
The backend Maven Wrapper downloads the required Maven distribution on its first run if needed.
Configuration
Backend: Gemini API key
The API key must remain on the backend. Do not put it in React code, commit it to Git, paste it into source files, or expose it in logs.

For Windows PowerShell, set the key for the current terminal session without echoing it:
$secureKey = Read-Host "Enter Gemini API key" -AsSecureString
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new("", $secureKey).Password
Remove-Variable secureKey
This environment variable applies to processes started from that PowerShell session. Set it again in a new session when needed.

Backend configuration supports:
Variable	Purpose	Default / requirement
GEMINI_API_KEY	Google Gemini Developer API credential	Required for live analysis
GEMINI_MODEL	Gemini model name	gemini-3.5-flash-lite in the reported implementation
AI_TIMEOUT_SECONDS	AI request timeout	45 in the reported implementation
CORS_ALLOWED_ORIGINS	Allowed browser origins	Configure for the frontend origin in deployment


Do not assume a model identifier will remain available indefinitely. Confirm current model availability and quota in Google AI Studio before deployment.
Frontend: API base URL
The frontend can use VITE_API_BASE_URL to locate the backend. For local development, the reported default is http://localhost:8080.

To set it explicitly, create frontend/.env.local:
VITE_API_BASE_URL=http://localhost:8080
Do not put Gemini credentials in any VITE_ variable. Vite exposes frontend environment variables to the browser bundle.
Running the application
Run the backend and frontend in separate terminals.
1. Start the backend (Windows PowerShell)
From the repository root:
Set-Location .\backend

# Set GEMINI_API_KEY in this same terminal before starting the server.
.\mvnw.cmd spring-boot:run
The backend starts on http://localhost:8080 unless configured otherwise.
2. Start the frontend
In a second terminal, from the repository root:
Set-Location .\frontend
npm run dev
Open the local URL printed by Vite. The usual development URL is http://localhost:5173.
3. Check backend health
Invoke-RestMethod -Uri "http://localhost:8080/api/health" -Method Get
Expected response:
{
  "status": "UP",
  "service": "BriefReady API"
}
The health endpoint confirms that the backend is responding. It does not by itself prove that Gemini analysis is working.
API endpoints
Method	Endpoint	Purpose
GET	/api/health	Backend health check
POST	/api/requirements/verify	Deterministic verification of submitted requirement evidence
POST	/api/analysis	Full AI-powered requirement analysis


Full analysis request
POST /api/analysis

Example request:
{
  "rawText": "Create a portfolio website for my photography business.",
  "projectType": "AUTO_DETECT"
}
Supported project type values in the reported implementation:
- AUTO_DETECT
- WEBSITE_WEB_APP
- MOBILE_APP
- API_BACKEND_SERVICE
The analysis response contains the preserved original request, requested and resolved project type, project-type confidence and rationale, executive summary, classified requirements and counts, vague expressions, missing-information checklist, clarification questions, editable brief, deliverables checklist, and human-review notice.

The exact DTO definitions in the backend are the source of truth for the current API contract.
Testing
Run backend tests from the backend directory:
.\mvnw.cmd test
Run frontend tests from the frontend directory:
npm test
Run lint checks:
npm run lint
Create a frontend production build:
npm run build
Automated tests should use mocked AI calls where appropriate so the test suite does not require a live Gemini API key. Live Gemini tests are separate and consume provider quota.
Security and privacy
- Gemini credentials are backend-only and must be supplied through environment variables.
- Never commit API keys, apikey.txt, .env files, private keys, or other secrets.
- Client request text is sent to the configured external AI provider for analysis. Do not submit confidential client information unless you have permission and have reviewed the provider's applicable data-use terms.
- Treat request text as untrusted input. Prompt-injection safeguards are defence-in-depth, not a guarantee.
- Source verification checks whether quoted text occurs at the supplied location in the original request. It does not prove that the AI interpreted the client's meaning correctly.
- AI-generated classifications, questions, and briefs are suggestions. A developer must review and approve the content before sharing it with a client.
- Do not describe the product as local-only or promise zero data retention.
Current status and limitations
The latest implementation report records:
- 27 backend automated tests passing.
- 3 frontend tests passing.
- ESLint passing with zero reported errors and warnings.
- Vite production build succeeding.
- Six live Gemini API test cases reportedly passing, including website, mobile, API/backend, vague request, minimal request, and prompt-injection scenarios.
These results are from the development report and should be reproduced against the current checkout before release.

Still pending in that report:
- Manual or automated browser acceptance testing across desktop, tablet, and mobile sizes.
- Public deployment of the frontend and backend.
- Incognito-window verification of the deployed product and all submission links.
Known technical limitation: exact quotation verification establishes lexical traceability, not semantic correctness. Human review remains necessary.
Project scope
The MVP focuses on single-request analysis, evidence-grounded classification, relevant missing-information checks, prioritised clarification questions, editable brief generation, and copying reviewed outputs.

Explicitly outside the MVP scope:
- User authentication and accounts.
- Persistent project history or a database.
- Multi-user collaboration and team management.
- Slack, WhatsApp, email, or project-management integrations.
- Vector databases, RAG, and multi-agent orchestration.
- Microservices and unrelated enterprise features.
Roadmap
The three improvements committed for Round 3 are:
1. Evidence-Verified Requirement Extraction — strengthen server-side verification of exact source quotations and canonical character spans, including malformed or unverifiable model output.
2. Context-Aware Missing-Information Detection — refine project-specific missing-field checks for websites/web applications, mobile applications, and API/backend services.
3. Impact-Based Clarification Question Prioritisation — improve question ranking based on impact on scope, architecture, estimation, timeline, and acceptance criteria.
These are Round 3 commitments, not claims that all refinement work is already complete.
