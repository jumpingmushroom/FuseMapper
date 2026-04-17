# FuseMapper Industrial Redesign — Design

**Date:** 2026-04-17
**Status:** Approved (brainstorm + grill-me)
**Scope:** Single redesign branch covering design system, chrome, panel view, dashboard, rooms, settings, print, interactions, responsive, and data migration.

---

## 1. Goals

- Shift the app's visual identity from generic SaaS to a tradesperson's industrial tool while keeping current drag-drop ergonomics.
- Make the panel view scannable at a glance for the scanning task "find breaker N and its load status" without expanding every row.
- Earn the Rooms page and Dashboard by surfacing load/health information instead of re-showing taxonomy.
- Support desk-first + tablet review; phones get a read-only list route; out-of-scope sizes show a message.
- Keep every decision grounded in data we already have in the Prisma schema.

### Non-goals

- Full undo/redo stack, colorblind-mode toggle, multi-template library, commercial/industrial presets, custom hex room colors, building-level overview diagrams, schematic/IEC-symbol rendering, page transitions, drag-drop on tablet, edit mode on phone.

---

## 2. Design system

### Typography

- **IBM Plex Sans** — UI, body, headings. Weights 400 / 500 / 600.
- **IBM Plex Mono** — all numeric / technical data: amperage, wattage, load %, circuit numbers, panel codes, breadcrumb segments. Weights 400 / 500.
- Loaded from Google Fonts; self-host later if desired.
- Sizes: 11px (labels, mono chips) / 13px (body) / 15px (default) / 18px (row header, panel card name) / 22px (page title).

### Color tokens

| Token | Value | Use |
| --- | --- | --- |
| `--slate-900` | `#0f1418` | sidebar bg |
| `--slate-800` | `#1c2126` | header strip chrome |
| `--slate-700` | `#2a3138` | separators |
| `--paper` | `#f7f6f3` | canvas bg |
| `--surface` | `#ffffff` | cards |
| `--ink` | `#14181c` | primary text |
| `--ink-muted` | `#5b6670` | secondary text |
| `--hairline` | `#e3e0d9` | borders |
| `--rail-mcb` | `#1d4ed8` | MCB fuse rail |
| `--rail-rcbo` | `#7c3aed` | RCBO fuse rail |
| `--rail-rcd` | `#a78bfa` | RCD fuse rail |
| `--rail-main` | `#b91c1c` | Main breaker |
| `--rail-spd` | `#d97706` | Surge protection |
| `--status-safe` | `#15803d` | load < 70% |
| `--status-warning` | `#b45309` | 70–90% |
| `--status-danger` | `#b91c1c` | ≥ 90% |
| `--status-inactive` | `#94a3b8` | `isActive=false` fuse |
| `--accent-primary` | `--rail-mcb` | focus rings, nav active bar |

### Room color palette (curated, 12 swatches)

```
#C83E3E  #D97706  #CA8A04  #65A30D
#0F766E  #0891B2  #2563EB  #6D28D9
#BE185D  #525252  #78716C  #44403C
```

All swatches have adequate contrast against both `--slate-900` sidebar and `--paper` canvas, and are distinguishable from the five rail colors. Free hex picker is removed.

### Icons

Lucide, 1.5 px stroke, sizes 14 / 16 / 20 / 24 px. Monochrome in chrome, status-colored on cards only when conveying state.

### Motion

150–300 ms ease-out. Used only for load-bar fill, fuse-status color transitions, row expand/collapse, DIN-pill tint changes, and undo-toast slide. No hover lifts, page transitions, or spring physics.

### Spacing

4 / 8 / 12 / 16 / 24 / 32 / 48 px scale. Cards: 12 px internal padding. Row header: 8 px vertical, 16 px horizontal.

### Breakpoints

- **Desktop** ≥ 1024 px — full tree, sidebar.
- **Tablet** 600–1023 px — collapsed-only lock, 56 px icon rail, "+ Add" FAB, drawer hidden, ⌘K disabled.
- **Phone** < 600 px — read-only list route.

---

## 3. Chrome & shell

### Sidebar

- 240 px fixed on desktop; 56 px icon-only on tablet (tooltips on hover/focus).
- `--slate-900` bg, right hairline border.
- Brand: monochrome lightning mark + "FuseMapper" (Plex Sans 500, 15 px) + "v1.0.0" (Plex Mono 400, 11 px) pinned bottom.
- Nav items 40 px tall: 16 px Lucide icon + label, slate-400 inactive, white + 3 px `--accent-primary` left bar when active (no soft fill).

### Sticky status bar (panel view only)

Full canvas width, 56 px tall, `--paper` bg, 1 px bottom hairline, sticks to top of scroll container.

Layout left → right:

1. **Breadcrumb** — Plex Mono 13 px. Segments clickable, chevrons `--slate-400`. Format `Main ▸ Row 2 · #5 ▸ Garage`. Back-arrow icon first.
2. **Main / feed breaker chip** — `MAIN 50A · 3P` (red rail dot for Main, purple for sub-panel feed case). Click opens panel settings drawer with full make / model / notes.
3. **Load readout** — `32.1 / 34.5 kW · 93%`. Wattage mono; % in `--status-warning` ≥ 70%, `--status-danger` ≥ 90%. ⚠ icon rendered alongside when over threshold (colorblind redundancy).
4. **Warning summary** — `⚠ 2 overloaded · 1 warning`. Muted when zero.
5. **Actions right** — Print icon button, Panel settings gear.

**Sub-panel case:** breadcrumb ends at current panel; main chip renders as `FEED 40A · Main/Row 2/#5` to mean "this is what feeds me." Wattage compares against feed amperage.

**Missing-data case:** panels without `mainBreakerAmperage` show `MAIN — set` as a prompt button; wattage readout hidden until configured.

### Other pages

Page header 64 px tall, `--paper` bg, `h1` 22 px left, primary action right. No sticky status bar on Dashboard / Rooms / Settings.

---

## 4. Panel view

### Row (collapsed — default)

48 px tall header.

- **Left:** chevron (Lucide `chevron-right`), row label (`Row 2`, Plex Sans 500, 15 px), slot count `10 / 10 slots` (Plex Mono 11 px muted).
- **Center:** DIN-rail pill strip (see below).
- **Right:** row-load readout `10.2 kW` (mono), warning badge `⚠ 2 overloaded` when present, Edit pencil.

### DIN-rail pill strip (the marquee element)

One pill per **slot** (`slotCapacity`, default 10). Multi-pole fuses span multiple slots as a single wider pill with internal 1 px dividers.

Pill anatomy:

- Background: fuse-type rail color.
- Fill: bottom 40 % load-status tint (safe / warning / danger / inactive).
- Overloaded pill: `--status-danger` fill + ⚠ icon + 300 ms pulse on state-change.
- Empty slot: dashed slate-300 outline.
- Label: circuit number, Plex Mono 500, 11 px, white or ink depending on rail contrast. Pole-spanning pills show circuit number once, centered.
- Hit area ≥ 44 px outer padding on tablet.

Pill behavior:

- **Hover (desktop):** tooltip shows fuse name + load % + amperage.
- **Click / tap:** expand the row and scroll-focus the fuse detail card.
- **Drop target:** highlights on drag-hover. Drop assigns device to that fuse. When the fuse has multiple possible parents (direct / socket / junction box), show a 3-option inline prompt anchored to the pill.

### Row (expanded)

Only one row expands at a time by default (expanding another collapses the previous). "Expand all" override kept in header.

- Horizontal row of fuse cards (see §5) with sub-trees (sockets / junction boxes / devices) beneath, joined by rails.
- Polishing pass: pastel card bg → white surface + 3 px top rail; soft shadows → 1 px hairline; connecting lines → `--hairline` lines with rail-colored endpoints.
- **Drag-drop auto-expand:** dragging a device over a collapsed row auto-expands it after 400 ms hover; stays expanded on drop.
- **Inactive fuses:** 40 % opacity, diagonal hairline overlay, no load contribution.

### Row validation

- Adding a fuse where `sum(poles) + newFuse.poles > slotCapacity` shows inline error on the add form.
- Legacy rows already exceeding capacity render a 1 px `--status-danger` border + `⚠ over slot capacity` header chip (flag, not auto-fix).

---

## 5. Fuse card

Size: 192 px × auto. `--surface` bg, 1 px `--hairline` border, 3 px rail-colored top edge.

Layout top → bottom:

1. **Header (24 px):** circuit number — Plex Mono 500, 20 px — top-left, **the hero**. Settings gear (Lucide `settings`, 14 px `--ink-muted`) top-right.
2. **Type line (16 px):** `RCBO 16A·C` (Plex Mono 11 px `--ink-muted`). Poles appended when > 1: `RCBO 16A·C · 3P`.
3. **Name:** Plex Sans 500, 13 px `--ink`. Wraps to max 2 lines with ellipsis.
4. **Room dot + primary room:** 6 px dot from curated palette + room name (Plex Sans 11 px muted). Shown only when one room accounts for > 50 % of the fuse's devices. Omitted otherwise.
5. **Load bar (6 px):** full card width, bottom of card. Status-tinted fill. Empty = slate-200 rail.
6. **Load readout:** `3.5 kW · 95%` (Plex Mono 11 px), % colored by status. Over 100 % gets ⚠ prefix. Same line as Name, right-aligned.

### Sub-panel variant

Below Name, add `→ Garage` link — Plex Mono 11 px, purple rail color. Click routes to the sub-panel.

### States

- Inactive: 40 % opacity, no load bar fill.
- Hover: `--hairline` border darkens; no shadow or lift.
- Drag-drop target: dashed outline in the sub-tree area below the card.

### Sub-tree under a fuse

- Same wiring metaphor as today, polished: 1 px `--hairline` vertical rails, rail-colored endpoint anchors, no pastel fills.
- **Socket node:** white card, left-edge strip in room color, label + code, children indented.
- **Junction box node:** same as socket, prefixed with a `junction` Lucide icon.
- **Device node:** compact pill — icon + name (Plex Sans 13 px) + watts (Plex Mono 11 px). Left-edge strip = room color.
- `+ Add load` rendered as a dashed hit-area slot (kept from current design).

### Dominant-room calculation (for the room dot)

For a fuse `f`, count devices `d` attached anywhere beneath `f` (direct, via socket, via junction box, via socket-under-junction-box). Group by `d.roomId` (devices inherit room through socket/junctionBox when their own room is null — traverse up). If the highest group's share of total devices is > 50 %, render the dot + that room name. Otherwise omit.

---

## 6. Other pages

### Dashboard — informative panel cards

- 3-col grid desktop, 2-col tablet.
- Card layout:
  - Name (Plex Sans 500, 18 px) + sub-panel breadcrumb chip when applicable (`← Main/Row 2/#5`).
  - Location line: `📍 Downstairs hallway` (Plex Sans 11 px muted).
  - **Mini health strip:** 16 px tall band of N × slotCapacity tiny pills (all rows flattened). Load-status colored. Empty slots dashed.
  - Metrics row (Plex Mono 13 px): `Main 50A · 32.1 kW (93%)`, `18 fuses`, `⚠ 2 overloaded` when present.
- `+ New Panel` opens a 2-step dialog:
  1. Pick template: **Norwegian 12-row household (NEK 400)** or **Blank**.
  2. Name + location.

### Rooms — reverse-lens view

- Room cards: swatch + name + `N devices · T kW` metrics. ⚠ when any feeding circuit is overloaded.
- Click card → inline expand (or `/rooms/:id` route):
  - **Feeding circuits:** list of fuse cards (panel-view cards, read-only), sorted descending by load. Click → jump to panel view with fuse focused and row auto-expanded.
  - **Devices in room:** flat list grouped by feeding circuit; counts + watts per group.
- Room edit: name + color (12-swatch picker only).

### Settings

Typography polish only. Existing Export/Import JSON + About cards kept. **New one-shot card:** "Data migration status" shown after the first boot post-deploy, listing hex → swatch decisions for each migrated room with a "map differently" override per row. Card dismisses permanently once acknowledged.

### Print

Reuses existing Norwegian NEK circuit-list doc. Typography swapped to Plex Sans + Plex Mono. Light-only stylesheet regardless of app shell. No other layout changes.

### Empty states

- **Zero panels:** dashboard shows a dashed hero card — "Create your first panel → pick a template" CTA.
- **New empty panel (Blank):** canvas shows a dashed Row 1 placeholder + inline hint "Click to add your first row · or drag from the device palette". Self-dismisses after first row added.
- **Zero rooms:** rooms page shows hint + "Add Room" action.

### Phone read-only list route

Served when viewport < 600 px.

- `/` → list of panels → tap → list of rows → tap → list of fuses, each with name, inline thin load bar, ⚠ when warning/overloaded.
- No tree, no pills, no drawer, no ⌘K.
- Bottom note: "Open on a larger screen to edit."

---

## 7. Interactions

### Drag-drop (desktop only)

- Drawer: current floating toggle + slide-out sidebar pattern.
- Drop targets:
  1. DIN-rail pill on collapsed row (preferred when target fuse is clear).
  2. Expanded fuse's sub-tree dashed slot.
  3. Row body → auto-expands after 400 ms hover.
- Ambiguous drop (multiple possible parents under a fuse): inline 3-option prompt at the pill/card.

### ⌘K command palette (desktop)

- ⌘K / Ctrl-K opens. Plex Mono input. Tab toggles between modes:
  - **Insert device** (default): device preset → panel → row → fuse → confirm. Arrow keys + Enter.
  - **Jump:** search panels, rooms, fuses by name / circuit number / code. Enter jumps.
- Not available on tablet.

### Tablet "+ Add" FAB

Bottom-right on tablet. Opens the Insert flow in a bottom-sheet, tap-driven; mirrors ⌘K Insert mode. Search → select row → select fuse → confirm.

### Undo toast

- Slides up from bottom-center after any mutating drag-drop, delete, move, or amperage change.
- Plex Sans 13 px message describing the change + `Undo` action.
- 6 s auto-dismiss. Only the most recent action is undoable. Dismissed on next mutation.
- Error state: same toast, danger-tinted, `Retry` action.
- Positioned above drawer toggle (desktop) / above FAB (tablet).

### Accessibility

- All icon-only buttons keep `aria-label`.
- Load-status redundancy: every red state also renders ⚠ + numeric %; every amber state renders ◐ + %. Safe green = no icon.
- Focus: row chevron + pills + fuse card + sub-tree nodes in tab order. 2 px `--accent-primary` outline, 2 px offset.
- ESC closes drawer, ⌘K, bottom sheets, and undo toast.
- Keyboard: Enter / Space toggles focused row header; Arrow-right expands; Arrow-left collapses.

---

## 8. Data migrations

One-off, run on first boot after deploy.

1. **Room colors → curated palette:** for each room, map `Room.color` to the nearest swatch by HSL hue distance. Store the mapping in a `RoomColorMigration` log table or JSON sidecar so the Settings override card can surface it.
2. **Row slot-capacity sanity:** for each row, compute `sum(fuse.poles)`. When > `maxFuses`, flag (do not auto-fix) for the `⚠ over slot capacity` header chip.
3. **Main breaker missing:** no data change; UI surfaces a `MAIN — set` prompt.

No destructive migrations. All changes reversible by rerunning the tool with the original hex stored in the migration log.

---

## 9. Rollout

Single branch (`redesign/industrial`), one merge per Q23. Development sequencing inside the branch:

1. Design tokens + font loading + palette constants.
2. Sidebar re-skin + page header treatment.
3. Sticky status bar + breadcrumb + main-breaker merge.
4. Fuse card + sub-tree re-skin (data compatible).
5. Row collapse-by-default + DIN-rail pill strip with pole-span logic.
6. Drag-drop integration (pill drop targets + auto-expand).
7. ⌘K palette + tablet FAB.
8. Undo toast + error toast.
9. Dashboard informative cards.
10. Rooms reverse-lens view + curated palette picker + migration.
11. Empty states + NEK household template seeder.
12. Tablet lock + phone list route.
13. Print typography pass.
14. A11y final pass: focus rings, keyboard expand/collapse, ⚠ redundancy check, screen-reader labels.

Each step can be reviewed separately within the branch but merges as one unit.

---

## 10. Testing

- **Unit:** load calculation, dominant-room traversal across device → socket → junctionBox, swatch migration mapping, pole-span width math, status-threshold boundaries.
- **Component:** fuse card and DIN-rail pill rendered for each of: safe / warning / danger / overloaded / inactive / sub-panel / no-data / multi-pole.
- **Smoke:** template-seeded panel renders without errors; drag-drop paths drawer → pill, drawer → card, drawer → auto-expand → card.
- **Manual:**
  - Print doc renders correctly on A4 with light-only styles.
  - Tablet breakpoint locks collapsed mode + shows FAB.
  - Phone breakpoint serves list route.
  - Undo toast reverts each mutation type.
  - ⌘K jump focuses correct location.
  - Migration report card is accurate and override saves cleanly.

---

## 11. Open questions (none blocking)

- Self-hosting Plex fonts — defer until bundle-size review.
- Whether undo toast should also cover row / panel deletes (probably yes; leaning on existing mutation inverses). Confirm during implementation.
- Whether the room-color migration log table is SQL-schema or JSON sidecar — implementation-plan decision.
