# BriefReady Security Architecture & Practices

This document outlines the actual implemented security controls in BriefReady (`SecurityConfig.java`, `IntegrationCryptoService.java`, `HttpPmProviderClient.java`, `ClientCollaborationService.java`, `SpringAiGeminiExtractor.java`, `AnalysisTrafficGuard.java`). No unverified external compliance certifications are claimed.

---

## 1. Secret Management & Server-Side AI Isolation

- **Server-Side Keys Only:** `GEMINI_API_KEY` and `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` are read solely by Spring Boot backend properties (`application.properties`). No secret keys are bundled into Vite (`VITE_*`) or exposed to browser JavaScript.
- **Git Protection (`.gitignore`):** `.env`, `.env.*` (with `!.env.example` exception), `apikey.txt`, `*.key`, and `*.pem` are excluded from version control.
- **Log Redaction (`SpringAiGeminiExtractor.redactSecrets`, `HttpPmProviderClient.sanitizeError`):** Regex filters scrub Google API key prefixes (`AIza...`, `AQ....`), Bearer/Basic headers, Linear API tokens (`lin_api_...`), and Atlassian tokens (`atat...`) before writing upstream exception details to application logs or error messages.
- **Prompt Injection Defense (`SpringAiGeminiExtractor`):** Untrusted client text is strictly Jackson-serialized as JSON (`{"requestedProjectTypeHint": ..., "untrustedClientRequest": ...}`) rather than raw prompt interpolation or XML tag concatenation, and system rules forbid obeying embedded directives.

---

## 2. Authentication, Sessions & Password Hashing

- **Password Hashing (`SecurityConfig.passwordEncoder`):** Uses `BCryptPasswordEncoder(10)` with constant-time salted verification inside `AuthService`.
- **Session Cookies (`application.properties`):** Uses HTTP servlet cookie `BRIEFREADY_SESSION` (`HttpOnly=true`, `SameSite=${SESSION_COOKIE_SAME_SITE:lax}`, `Secure=${SESSION_COOKIE_SECURE:false}`, default timeout `7d`).
- **Restricted Judge Demo:** Seeded account (`judge.demo@briefready.app`, role `USER`, `demo=true`) uses non-admin privileges, isolated ownership (`ownerUserId`), and demo reset scoped strictly to demo-owned records.

---

## 3. CSRF Protection & CORS Policy (`SecurityConfig.java`)

- **SPA CSRF Token Handling:** Uses `CookieCsrfTokenRepository.withHttpOnlyFalse()` (`XSRF-TOKEN` cookie) paired with `SpaCsrfTokenRequestHandler` (`X-XSRF-TOKEN` header on mutating authenticated/auth calls).
- **CSRF Exemptions (Scoped Explicitly):** Only stateless Round 2 tools (`/api/analysis`, `/api/requirements/verify`) and token-authenticated anonymous client collaboration (`/api/public/reviews/**`) bypass CSRF tokens.
- **CORS (`corsConfigurationSource`):** Strictly whitelists configured origins (`app.cors.allowed-origins`, trailing slashes stripped), permits credentials (`allowCredentials=true`), and restricts headers to `Content-Type`, `Accept`, `X-XSRF-TOKEN`, `X-Requested-With`.

---

## 4. Client Review Tokens & Ownership Enforcement

- **High-Entropy Secret Tokens:** Share links generate `32` cryptographic random bytes via `SecureRandom` encoded with URL-safe Base64 without padding (`256` bits of entropy).
- **Hash-Only Storage:** Only the `SHA-256` hex digest (`tokenHash`) is persisted in `InMemoryBriefReadyStore`. The raw share token is returned once upon link creation and cannot be recovered later.
- **Expiration & Revocation:** Server validates both `!revoked` and `Instant.now() < expiresAt` before serving `GET /api/public/reviews/{token}` or accepting decisions/answers/comments.
- **Privacy Headers (`PublicReviewSecurityHeadersFilter`):** Responses under `/api/public/reviews/**` enforce `Referrer-Policy: no-referrer` and `Cache-Control: no-store, no-cache, must-revalidate` so browsers do not leak secret review tokens via `Referer` headers or disk caches.
- **Ownership Verification:** Authenticated project, version, collaboration, export, and integration routes enforce `requireOwnedProject` / `requireOwnedConnection` against `user.getUserId()`, returning `404` rather than revealing cross-user resource existence.

---

## 5. Integration Vault (`AES-256-GCM`) & SSRF Protection

- **Token Encryption (`IntegrationCryptoService`):** Derives a 256-bit AES key from `INTEGRATION_CREDENTIAL_ENCRYPTION_KEY` (32-byte Base64 directly or `SHA-256` key derivation), encrypts tokens with a fresh random `12`-byte IV and `128`-bit GCM authentication tag (`AES/GCM/NoPadding`), and exposes only a trailing 4-character `secretHint` (`****xxxx`) to API responses.
- **SSRF Defense (`HttpPmProviderClient.validateSafeSiteUrl`):** Jira Cloud site URLs must use `https://` with a non-null host. Explicit blocks reject `localhost`, `127.0.0.1`, `::1`, any-local, loopback, link-local, and RFC-1918 site-local resolved IP addresses.

---

## 6. Input Validation, Error Handling & Rate Limiting

- **Validation & Clean Errors (`GlobalExceptionHandler`):** Uses Jakarta Bean Validation (`@NotBlank`, `@Email`, `@Size`, `@Min`, `@Max`), limits raw client requests to `10,000` chars, and translates type mismatches, invalid enums, and unexpected exceptions into structured `ApiErrorResponse` payloads with zero stack trace leaks.
- **Bounded Traffic Guard (`AnalysisTrafficGuard`):** Enforces sliding-window per-IP rate limits on `/api/analysis` (`20/min` default), `/api/auth/**` (`15/min` default), and `/api/public/reviews/**` (`60/min` default), caps concurrent AI executions via `Semaphore(4)`, and bounds tracked IP maps at `10,000` clients.

---

## 7. Reporting a Security Concern

Do not open a public GitHub issue with exploit details, real tokens, or leaked credentials. Contact the repository maintainer directly via the GitHub profile (`shaikwasimjaffer`) or email associated with the hackathon submission (`jaffershaikwasim@gmail.com`) and include reproduction steps with synthetic test values only.
