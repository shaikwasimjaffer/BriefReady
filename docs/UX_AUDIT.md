# BriefReady UX Audit

## Ten highest-impact issues

| Issue | Current experience | Friction | Redesign direction | Components |
|---|---|---|---|---|
| 1. Analysis is one long page | Summary, requirements, questions, deliverables, brief, and refinement stack vertically | Users must scroll to find their current task | Separate work into focused, stateful sections with persistent navigation | `App.jsx`, `Sidebar.jsx` |
| 2. Source message dominates the overview | Full original request is always expanded | Evidence is important but takes first-screen space | Collapse by default; expose full message on demand and open it when Inspect is used | `ExecutiveSummaryPanel.jsx`, `App.jsx` |
| 3. Inspect can feel broken | Selection highlights evidence in a distant source block | The selected quote may be off-screen | Switch to Overview, open the source disclosure, scroll to it, and highlight the match | `App.jsx`, `ExecutiveSummaryPanel.jsx` |
| 4. Verification wording conflicts with requirement status | An unclear requirement can also say “VERIFIED” | Users can read source matching as confirmation of scope | Call it “Source quote matched” beside the evidence | `RequirementsSection.jsx` |
| 5. Repeated actions add row noise | Every requirement/question repeats inspect, edit, copy, and remove | Action choices compete with reading and classification | Keep the primary status visible and progressively disclose secondary operations | `RequirementsSection.jsx`, `GapsAndQuestionsSection.jsx` |
| 6. Overview duplicates counts and actions | Counts repeat; export/share actions appear in multiple toolbars | Repetition obscures the current next step | Show counts once; consolidate copy actions; keep export in the project toolbar | `ExecutiveSummaryPanel.jsx`, `RequirementsSection.jsx`, `CopyActionsBar.jsx`, `WorkspaceHeader.jsx` |
| 7. Long brief text can scroll inside the page | Textareas cap at a fixed height | Nested scrollbars clip context and create scroll traps | Let long fields grow with their content | `AutoResizeTextarea.jsx`, `EditableBriefSection.jsx` |
| 8. Technical language leaks into user-facing copy | Raw enum values and backend verification language can appear | First-time users must decode implementation terms | Format project types and use plain-language status guidance | `ExecutiveSummaryPanel.jsx`, `App.jsx` |
| 9. Priority levels are hard to distinguish | Medium and low badges have similar neutral treatment | Scanning questions by urgency is difficult | Increase border/surface distinction while retaining explicit labels and icons | `GapsAndQuestionsSection.jsx` |
| 10. Toolbars have competing primary actions | Save/share/export/reset sit close together | Users cannot tell which operation is appropriate | Keep one contextual primary action; group secondary operations | `WorkspaceHeader.jsx`, `App.jsx` |

## Design principles

- Keep the source text and server evidence immutable and traceable.
- Let users work in focused sections instead of one continuous report.
- Make the next useful action visible without promoting every capability equally.
- Keep all existing project, collaboration, versioning, export, and integration behavior intact.
