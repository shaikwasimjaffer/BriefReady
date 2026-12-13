# BriefReady Design System

## Foundations

BriefReady uses a neutral, text-first visual system for source review and project handoff. Status is always communicated with a label or icon as well as a surface or border.

### Typography

Primary interface font: Inter, followed by the system sans-serif stack. Use monospace only for technical identifiers and numeric counters.

| Role | Size | Weight | Line height |
|---|---:|---:|---:|
| Hero | 36px | 650 | 1.15 |
| Page title | 30px | 650 | 1.2 |
| Section title | 22px | 600 | 1.3 |
| Subsection | 18px | 600 | 1.35 |
| Card title | 16px | 600 | 1.4 |
| Body | 15px | 400 | 1.6 |
| Supporting body | 14px | 400 | 1.5 |
| Button | 14px | 550 | 1.2 |
| Field label | 13px | 550 | 1.4 |
| Metadata | 12px | 450 | 1.4 |

### Color tokens

| Token | Value |
|---|---|
| Page | `#F7F8F8` |
| Surface | `#FFFFFF` |
| Subtle surface | `#F1F3F3` |
| Hover surface | `#F5F6F6` |
| Primary text | `#17191B` |
| Secondary text | `#5F6870` |
| Muted text | `#858D94` |
| Border | `#E2E6E7` |
| Strong border | `#CDD3D5` |
| Accent | `#326456` |
| Focus | `#326456` |

Accent green is reserved for focus and meaningful success states. Status colors always pair with text or an icon.

### Spacing and dimensions

Use a 4px spacing base with common steps at 4, 8, 12, 16, 20, 24, 32, 40, 48, 56, 64, and 80px. Standard buttons are 40px high; mobile primary actions target 44px. Cards use 10px corners, inputs 8px, modals 14px, and large panels 12px.

### Interaction patterns

- Primary actions use a dark fill and are limited to one per context.
- Secondary actions use a white surface and neutral border.
- Tertiary actions use quiet text with a clear hover and focus state.
- Destructive operations are separated and confirmed.
- Long source, scope, and project detail uses progressive disclosure.
- Honor `prefers-reduced-motion` for nonessential animation.

### Responsive layout

Use a centered page container up to approximately 1200px, with 32px desktop, 24px tablet, and 16px mobile outer padding. Collapse secondary navigation and stack actions at narrow widths. Avoid horizontal overflow.

## Implementation note

The app currently has legacy Tailwind color and spacing literals across many components. The token table is the product-wide target; future component changes should consume shared CSS variables rather than introducing new literals.
