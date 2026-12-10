# FarmOps design system

Use the approved sun-and-fields mark, warm cream canvas, forest ink and compact orange actions. Reserve illustrated scenery for occasional onboarding or empty states. Keep working surfaces flat and free of grain so dates, quantities and decisions stay legible. [Landing styles](../../frontend/src/features/landing/style.css) · [Illustration palette](../../frontend/src/features/landing/scene.js)

## Colour

| Use | Foreground on background | Application |
|---|---|---|
| Brand | Forest `#102F28` on cream `#FFF3D6` | Canvas, wordmark, page titles. Reverse for selected navigation. |
| Primary | Deep ink `#10231D` on orange `#ED512F` | One main action per task area. Hover `#FF6A3F`. Keep the dark label. |
| Supporting accents | Leaf `#287455`, sun `#FFBC37`, lime `#B5D35E`, teal `#74C9BB` | Existing mark, small illustrations and labelled chart series |
| Working surfaces | Forest or muted `#50645C` on paper `#FFFCF4` | Panels, fields and rows. Control outline `#687970`, decorative divider `#DDDCCB`. |
| Success | `#205D40` on `#E2F2E4` | Approved, paid, complete |
| Warning | `#864500` on `#FFF0C8` | Due soon, low stock, weather conflict |
| Error | `#A02D22` on `#FFE8E1` | Failed, rejected, invalid |
| Information | `#165563` on `#E0F4F1` | Submitted, awaiting review |
| Neutral | `#50645C` on `#F0F1EB` | Draft, archived, data unavailable |

Working surfaces and semantic pairs are proposed additions. Pair every status with a label and meaningful icon. Show forecast age and uncertainty explicitly. Missing data is distinct from zero or safe conditions.

## Type and layout

- Keep the local **Anton** face for the wordmark and short page titles at 32/38 px, 26/32 on mobile. Use **Helvetica Neue, Arial, sans-serif** for operational content. Section headings 20/26 bold, body and inputs 16/24, table text and labels 14/20, metadata 13/18. Use sentence case, tabular figures, explicit units and right-aligned amounts.
- Use a 4 px base with 8, 12, 16, 24, 32 and 48 px steps. Group labels 8 px above controls, related fields 16 px apart and sections 24–32 px apart. Use 24 px desktop gutters and a 12-column grid. Cap forms at 680 px and work areas at 1440 px.
- **Sidebar** · 240 px cream panel with the original mark, role name and grouped 44 px links. Forest fill and cream text identify the current page. Keep Help at the foot where applicable.
- **Header** · 64 px paper bar with breadcrumb, current farm or employment context, messages where eligible, notifications and account. Put the page heading and primary action beneath it. Show the active farm prominently before a supervisor decides.

## Components

| Component | Behaviour |
|---|---|
| Buttons | 44 px minimum height, 16 px horizontal padding, 5 px radius. Primary uses orange, 2 px forest edge and a restrained 2 px bottom shadow. Secondary uses a forest outline. Use text links for navigation and explicit red verbs for destructive actions. Show progress and prevent duplicate submission. |
| Inputs | Persistent label, 44 px control, 6 px radius, visible outline, units and help as needed. Associate errors with fields and preserve values. Explain unavailable actions beside the control. |
| Cards | Paper surface, 1 px divider, 8 px radius, 16–24 px padding. Group one related decision or summary. Use simple rows for repeated records. |
| Tables | Filter bar, labelled sortable headers, 48 px default rows, aligned numeric columns and visible row actions. Preserve filters on return. Keep selection separate from opening a record. |
| Badges | Short semantic label, optional icon, 13 px bold type and 4 × 8 px padding. Keep state distinct from an actionable button. |
| Modals | Use for a short decision. Name the affected record and consequence, show required reasons and provide Cancel. Move focus inside, contain it, support Escape and restore focus on close. Use full pages for complex reviews. |
| Dropdowns | Prefer native selects for short lists, searchable selection for long farm or worker lists. Support arrows, Enter and Escape. Display the current selection and prevent clipping. |
| Notifications | Header opens a dated inbox with read state and direct links. Use brief status messages for routine saves, persistent inline notices for blocked work and a durable receipt for payments. Deduplicate repeated alerts. |

## States and small screens

| State | Response |
|---|---|
| Loading | Reserve content space, announce busy state and retain existing rows during refresh with a freshness label. |
| Empty | Distinguish first use from filtered results. Offer one permitted next step or Clear filters. |
| Error | Explain the failed action, retain input and offer recovery. Check transaction status before inviting another payment attempt. |
| Success | Confirm the outcome and next owner. Update the record in place and announce the change without moving focus. |

At 1024 px and above, keep the sidebar visible. At 760–1023 px use a navigation drawer and two columns where space permits. Below 760 px use one column, 16 px gutters, a 56 px header and a labelled menu button. Prioritize record name, status, due date or amount and next action. Stack secondary fields in detail. Keep genuine comparison tables in a labelled horizontal scroll region.

## Accessibility checks

Target WCAG 2.2 AA. Verify 4.5:1 normal text, 3:1 large text and 3:1 meaningful controls and graphics. Provide a skip link, landmarks, logical headings, keyboard operation, visible current navigation and a 3 px forest focus ring with a 3 px cream gap. Reverse the ring on dark surfaces. Use 44 × 44 px touch targets. Test keyboard focus under sticky bars, 200% zoom and reflow at 320 CSS px. Provide text summaries for charts and descriptive labels for icon buttons. Use 120–180 ms colour or opacity transitions and remove nonessential motion under reduced-motion preferences.
