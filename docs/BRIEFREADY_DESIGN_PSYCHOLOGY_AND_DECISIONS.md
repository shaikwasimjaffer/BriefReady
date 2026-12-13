# BriefReady — Design Psychology & Engineering Decisions

**Branch:** `round3-final-build`  
**Stack:** React 19 + Vite 8 + Tailwind CSS 4 + Java 21 / Spring Boot 4.2.0  
**Scope:** Conversation-first, strict monochrome workspace redesign & usability hardening.

---

## 1. Visual Language & Perceptual Contrast (`frontend/src/index.css`)

- **Palette & Neutral Hierarchy:** All user-facing screens use strict neutral tokens (`--background: #FFFFFF`, `--surface: #FAFAFA`, `--surface-secondary: #F4F4F2`, `--foreground: #111111`, `--foreground-secondary: #505050`, `--foreground-muted: #666666`, `--border: #E8E8E6`, `--border-strong: #D2D2CF`). Purple branding, gradients, glow borders, and pastel status containers were eliminated and verified programmatically (`audit_colors` across landing, workspace, and public review DOM returned zero channels exceeding neutral RGB spread `> 14` and zero gradients).
- **Accessible Contrast Fix:** Muted metadata previously used `#858585` (`~3.6:1` on white), which fails WCAG 2.2 AA on small helper labels. Upgrading muted labels to `#666666` (`~5.74:1` on `#FFFFFF`) preserves monochrome restraint while ensuring captions, character counters, and timestamps remain legible.
- **Non-Colour Status Coding:** Requirement classifications (`CONFIRMED`, `UNCLEAR`, `MISSING`) and source verification (`VERIFIED`, `POSITION CORRECTED`, `UNVERIFIED`) pair neutral surfaces/solid vs. dashed borders with explicit monochrome symbols (`●`, `◐`, `○`) and text labels so colour-blind users never lose meaning.

---

## 2. Typography Psychology (`index.css`, `RequestForm.jsx`, `EditableBriefSection.jsx`)

- **Font Family & Tone:** Uses a restrained UI sans stack (`"Geist Sans", Inter, ui-sans-serif, system-ui, sans-serif`) for calm technical credibility rather than decorative or novelty display fonts.
- **Hierarchy & Reading Measure:**
  - Landing page headline (`RequestForm.jsx`, `<h2>` `text-2xl sm:text-3xl font-semibold tracking-tight`): `"Turn client requests into clear project briefs."`
  - Optimal line length on landing (`App.jsx`, `max-w-[760px]` pre-analysis) and active analysis (`max-w-[880px]` post-analysis) keeps body prose and 15-section generated project briefs within a comfortable `65–80` character reading measure.
  - **Tabular & Monospace Discipline:** Version badges (`v1`, `v2`), character counters (`0 / 10,000 chars`), requirement counts, and timestamps use `tabular-nums`; monospace is reserved for UTF-16 source quotation offsets (`[10..31)`), version hashes, and micro labels.

---

## 3. Cognitive Load Reduction (`App.jsx`, `PropertiesPanel.jsx`, `Sidebar.jsx`)

- **Clean First-Time Entry:** Before analysis starts, `App.jsx` intentionally omits the right-side `PropertiesPanel` (`viewMode === 'workspace' && Boolean(analysis)`), eliminating an empty `"Nothing here yet"` inspector sidebar on first visit and keeping attention anchored on the headline and single primary composer.
- **Structured Reading Sequence:** Post-analysis results follow a sequential decision flow:
  1. Honest 6-stage progress rail (`Analyse -> Review -> Clarify -> Brief -> Save -> Share / Export`)
  2. Verbatim `Original Client Request` & `Executive Summary` (`ExecutiveSummaryPanel.jsx`)
  3. Markdown & File Export Strip (`CopyActionsBar.jsx`)
  4. `Requirements & Source Verification` (`RequirementsSection.jsx`)
  5. `Vague Expressions`, `Missing Information`, and `Clarification Questions` (`GapsAndQuestionsSection.jsx`)
  6. `Expected Deliverables` (`DeliverablesSection.jsx`)
  7. Editorial 15-Section `Project Brief` (`EditableBriefSection.jsx`)
  8. Bottom continuation composer (`RequestForm.jsx` with `hasAnalysis`)

---

## 4. Hick's Law, Fitts's Law & Gestalt Grouping

- **Clear Primary vs. Secondary Actions (`WorkspaceHeader.jsx`, `RequestForm.jsx`):**
  - Only the primary step at each moment receives filled `#111111` styling (`Analyze Request`, `Save Project` / `Save vN`, `Try Judge Demo`, `Open Workspace`). Secondary actions (`Versions`, `Share Review`, `Export / PM`, `Reset`, `Inspector`) use hairline neutral borders (`#E8E8E6`).
  - Keeping category `<select>` compact (`sm:w-44`) prevents footer wrapping at desktop width (`1440px`), keeping composer controls aligned on one baseline.
- **Gestalt Proximity & Common Region:**
  - In `RequirementsSection.jsx` and `ExecutiveSummaryPanel.jsx`, each extracted requirement sits alongside its verbatim `sourceQuote` and UTF-16 offset `[start..end)`, and selecting `"Inspect"` highlights the exact span inside the preserved `Original Client Request`.
  - In `PublicReviewPage.jsx`, client approval controls (`Approve`, `Request Changes`, `Reject`) and optional rationale notes stay grouped inside each individual requirement row rather than a disconnected summary form.

---

## 5. Progressive Disclosure & Recognition Over Recall

- **Progressive Disclosure (`PropertiesPanel.jsx`, `RequestForm.jsx`, `EditableBriefSection.jsx`):**
  - Default overview inspector shows concise project totals; clicking any requirement, question, or deliverable switches the contextual inspector in place cleanly without leaving the reading stream.
  - Inside active workspaces (`RequestForm.jsx` continuation mode), full-message raw editing is tucked cleanly behind an expandable `<details>` disclosure (`"Edit full Original Client Message directly"`) so routine follow-up clarifications stay clutter-free.
- **Honest Goal-Gradient Feedback (`App.jsx`, `ExportAndIntegrationsModal.jsx`, `ConfirmDialog.jsx`):**
  - The workspace progress bar (`nav[aria-label="Workspace workflow progress"]`) derives completion markers strictly from real application state (`analysis`, reviewed edits, `editedBriefFields`, `activeProject`, `projectReviews`), never fabricated percentages.
  - Primary async buttons display explicit in-flight and post-completion states (`Analyzing Request...`, `Saving...`, `Restoring...`, `Document ready — downloaded ...`, `"Project saved in this browser."`).

---

## 6. Error Prevention, Trust & Transparency

- **Destructive Safety & Non-Destructive Restores (`ConfirmDialog.jsx`, `VersionHistoryDrawer.jsx`, `ProjectsDashboard.jsx`):**
  - Starting a new analysis over existing work, deleting a browser project, or resetting the Judge Demo sandbox triggers `ConfirmDialog` with explicit scope explanation (`"Its saved versions, client review links, and export mappings will also be removed from this browser."`) and async double-click locking.
  - Restoring an earlier version in `VersionHistoryDrawer.jsx` creates a new current version (`Restore as New Version`) without overwriting historical snapshots.
  - Empty project rename inputs trigger immediate inline validation (`"Enter a project title before saving."`) before touching IndexedDB or the API.
- **IndexedDB & In-Memory Honesty (`projectIndexedDb.js`, `ProjectsDashboard.jsx`, `ClientReviewManagerModal.jsx`):**
  - `writeScopeRecord` in `projectIndexedDb.js` now rejects cleanly on IndexedDB transaction error/abort (`QuotaExceededError`, blocked writes) instead of resolving silently, preventing false `"Saved"` notices.
  - Workspace banners explicitly state `"Saved locally in this browser via IndexedDB"`, while collaboration links and PM connections explicitly state in-memory server behaviour (`PublicReviewPage.jsx`, `ClientReviewManagerModal.jsx`).
