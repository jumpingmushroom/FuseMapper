# Industrial Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Execute the industrial redesign of FuseMapper on a single branch, covering design tokens, chrome, panel view, dashboard, rooms reverse-lens, interactions (drag-drop + ⌘K + undo toast), tablet + phone responsive behavior, NEK templates, data migration, and print polish.

**Architecture:** Design tokens layered as CSS custom properties + a Tailwind extension. All new primitives live under `client/src/components/ui`. Pure logic (pole-span math, dominant-room calc, swatch migration, seed data) lives in `packages/shared` with Vitest tests. React components get manual verification via the docker-compose cycle per CLAUDE.md. React Query remains the data layer; one new client-side `lastMutation` store (zustand) supplies the undo-toast inverse.

**Tech Stack:** React 18 + Vite + TypeScript + Tailwind + Zustand + React Query + @dnd-kit + Lucide + react-router-dom · Express + Prisma + SQLite + Zod · Vitest + @testing-library/react (new) · IBM Plex Sans/Mono via Google Fonts.

**Spec reference:** `docs/superpowers/specs/2026-04-17-industrial-redesign-design.md`

**Branch:** `redesign/industrial` (single merge)

**Development cycle per CLAUDE.md:** after each phase boundary run `docker compose build && docker compose up -d && docker compose logs --tail=100` to verify, then push. Small per-task commits inside phases; phase boundary is where the docker cycle runs.

---

## File Structure

### New files

**Shared package (`packages/shared/src/`)**
- `constants/theme.ts` — color token values + rail mapping + room swatch palette (source of truth)
- `constants/templates.ts` — NEK 400 household template definition
- `utils/slot-capacity.ts` — pole-span and capacity math
- `utils/dominant-room.ts` — calculates > 50% dominant-room id from a fuse's descendants
- `utils/swatch-migration.ts` — nearest-swatch-by-HSL-hue mapping + migration log shape
- `utils/seed-template.ts` — expands a template into rows + fuses payload
- Vitest configs and test files alongside each (`*.test.ts`)

**Server package (`server/src/`)**
- `routes/templates.ts` — POST `/api/panels/from-template` endpoint
- `scripts/migrate-room-colors.ts` — one-shot migration runner
- `migrations/room-color-migration.json` (output) — generated on first run, read by Settings UI

**Client (`client/src/`)**
- `components/ui/DinPill.tsx` — a single DIN-rail slot pill
- `components/ui/DinRailStrip.tsx` — horizontal strip for a row
- `components/ui/LoadBar.tsx` — 6 px horizontal load indicator
- `components/ui/StatusChip.tsx` — load readout pill with ⚠ redundancy
- `components/ui/Breadcrumb.tsx` — mono breadcrumb with chevron separators
- `components/ui/StickyStatusBar.tsx` — panel-view top bar (breadcrumb + main chip + readout + warnings)
- `components/ui/HealthStrip.tsx` — flattened panel pill strip for dashboard cards
- `components/ui/SwatchPicker.tsx` — 12-swatch room-color picker
- `components/ui/UndoToast.tsx` — bottom-center toast with Undo/Retry
- `components/ui/CommandPalette.tsx` — ⌘K palette (desktop)
- `components/ui/AddFab.tsx` — bottom-right FAB (tablet) that opens tap-driven insert flow
- `components/ui/InsertFlow.tsx` — shared device-insert flow (used by both CommandPalette and AddFab)
- `components/layout/ResponsiveGate.tsx` — viewport-based wrapper that chooses desktop-tree / tablet-locked / phone-list
- `components/panel/PanelHeader.tsx` — wraps StickyStatusBar with breadcrumb + main chip for panel view
- `components/panel/RowCollapsed.tsx` — collapsed row: pill strip + readout + badges
- `components/panel/RowExpanded.tsx` — expanded row: current tree layout with polishing
- `components/dashboard/PanelCard.tsx` — informative dashboard card
- `components/rooms/RoomExpanded.tsx` — reverse-lens expanded room detail
- `components/settings/MigrationCard.tsx` — one-shot migration status card
- `pages/PhoneList.tsx` — phone route
- `stores/lastMutation.ts` — zustand store holding most recent inverse mutation for undo
- `stores/expandedRow.ts` — zustand store: one expanded row at a time
- `hooks/useBreakpoint.ts` — reports `desktop | tablet | phone`
- `hooks/useCommandPalette.ts` — ⌘K key binding + state
- `hooks/useDominantRoom.ts` — memoized fuse → dominant room
- Vitest config + `*.test.ts` beside utilities; `*.test.tsx` for DinPill/LoadBar (visual-state rendering)

### Files that get meaningfully modified

- `client/tailwind.config.js` — replace existing color map with new tokens + add spacing/font extensions
- `client/src/index.css` — add `@font-face` / `@import` for Plex; replace base color utilities
- `client/src/main.tsx` — mount ResponsiveGate wrapper around AppShell
- `client/src/App.tsx` — add `/panels/new`, render PhoneList at phone breakpoint
- `client/src/components/layout/AppShell.tsx` — sidebar restyle + width collapsing
- `client/src/pages/Dashboard.tsx` — use new PanelCard + 2-step New Panel dialog
- `client/src/pages/PanelEditor.tsx` — wire StickyStatusBar + collapsed-default + breadcrumbs
- `client/src/pages/RoomsPage.tsx` — reverse-lens layout + SwatchPicker
- `client/src/pages/SettingsPage.tsx` — add MigrationCard
- `client/src/components/panel/PanelTree.tsx` — delegate row rendering to RowCollapsed/RowExpanded, drive from expandedRow store
- `client/src/components/panel/RowNode.tsx` — either reused or split into RowCollapsed / RowExpanded
- `client/src/components/panel/FuseNode.tsx` — restyle: circuit-number hero, room dot, LoadBar primitive, rail top-edge, tokens
- `client/src/components/panel/MainBreakerNode.tsx` — removed from tree (merged into StickyStatusBar)
- `client/src/components/panel/SocketNode.tsx`, `JunctionBoxNode.tsx`, `SocketChain.tsx`, `HardwiredDeviceBranch.tsx` — left-edge room color strip + token cleanup
- `client/src/components/panel/PrintableCircuitList.tsx` — typography pass (Plex)
- `client/src/components/device/DevicePalette.tsx` — hide on tablet, add drag from drawer
- `client/src/components/dnd/DndProvider.tsx` — pill as drop target + 400 ms auto-expand-on-hover
- `server/src/index.ts` — mount templates route
- `server/prisma/schema.prisma` — no schema change required (all features use existing columns); document that decision inline

### Files removed

- None. All existing functionality preserved; removed visual elements (pastel card fills, shadows, central main-breaker card) go via replacement, not deletion of files.

---

## Task Index

- Phase 0 — Project setup
  - Task 0.1: Create branch and add Vitest
- Phase 1 — Design tokens & primitives
  - Task 1.1: Add Plex fonts + base CSS
  - Task 1.2: Rewrite Tailwind tokens
  - Task 1.3: Token test page (dev-only)
- Phase 2 — Shared pure logic (TDD)
  - Task 2.1: `slot-capacity.ts`
  - Task 2.2: `dominant-room.ts`
  - Task 2.3: `swatch-migration.ts`
  - Task 2.4: `templates.ts` + `seed-template.ts`
- Phase 3 — Chrome
  - Task 3.1: Sidebar re-skin
  - Task 3.2: Page header pattern
- Phase 4 — Panel view core
  - Task 4.1: `useBreakpoint` hook
  - Task 4.2: `expandedRow` store
  - Task 4.3: `LoadBar` primitive
  - Task 4.4: `StatusChip` primitive
  - Task 4.5: `Breadcrumb` primitive
  - Task 4.6: `StickyStatusBar` composite
  - Task 4.7: `DinPill` primitive
  - Task 4.8: `DinRailStrip`
  - Task 4.9: `RowCollapsed`
  - Task 4.10: `RowExpanded` polishing
  - Task 4.11: Fuse card redesign
  - Task 4.12: Sub-tree polishing (socket/junction/device)
  - Task 4.13: Wire PanelEditor to new components
  - Task 4.14: Docker cycle + manual verify
- Phase 5 — Interactions
  - Task 5.1: `lastMutation` store + `UndoToast`
  - Task 5.2: Wire undo for move / delete / amperage mutations
  - Task 5.3: DnD: pill drop target + auto-expand-on-hover
  - Task 5.4: `InsertFlow` composite
  - Task 5.5: `CommandPalette` (desktop)
  - Task 5.6: `AddFab` (tablet)
  - Task 5.7: Docker cycle + manual verify
- Phase 6 — Other pages
  - Task 6.1: Dashboard `PanelCard` + `HealthStrip`
  - Task 6.2: 2-step New Panel dialog (with template picker)
  - Task 6.3: Rooms reverse-lens
  - Task 6.4: `SwatchPicker` + migrate Room editor
  - Task 6.5: Docker cycle + manual verify
- Phase 7 — Empty states & templates
  - Task 7.1: Server template route
  - Task 7.2: Inline hint strip on empty panels
- Phase 8 — Responsive
  - Task 8.1: `ResponsiveGate` wrapper
  - Task 8.2: Tablet collapsed-only lock
  - Task 8.3: `PhoneList` page
- Phase 9 — Data migration
  - Task 9.1: `migrate-room-colors.ts` script
  - Task 9.2: Settings `MigrationCard`
  - Task 9.3: Docker cycle: run migration in entrypoint
- Phase 10 — Print + A11y final pass
  - Task 10.1: Print typography
  - Task 10.2: A11y audit (focus rings, keyboard expand, ⚠ redundancy, aria labels)
- Phase 11 — Ship
  - Task 11.1: Final docker rebuild + smoke test
  - Task 11.2: Push + merge

---

## Phase 0 — Project setup

### Task 0.1: Create branch and add Vitest

**Files:**
- Modify: `package.json`
- Modify: `client/package.json`
- Modify: `packages/shared/package.json`
- Create: `client/vitest.config.ts`
- Create: `packages/shared/vitest.config.ts`
- Create: `client/src/test/setup.ts`

- [ ] **Step 1: Create the branch**

```bash
git checkout -b redesign/industrial
```

- [ ] **Step 2: Add Vitest + jsdom + testing-library to client**

```bash
npm install -D -w client vitest @vitest/ui @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

- [ ] **Step 3: Add Vitest to shared**

```bash
npm install -D -w packages/shared vitest @vitest/ui
```

- [ ] **Step 4: Create `client/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
  resolve: {
    alias: {
      '@fusemapper/shared': path.resolve(__dirname, '../packages/shared/src'),
    },
  },
});
```

- [ ] **Step 5: Create `client/src/test/setup.ts`**

```ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 6: Create `packages/shared/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
});
```

- [ ] **Step 7: Add test scripts**

In `client/package.json` scripts:
```json
"test": "vitest run",
"test:watch": "vitest"
```

In `packages/shared/package.json` scripts:
```json
"test": "vitest run",
"test:watch": "vitest"
```

In root `package.json` scripts:
```json
"test": "npm run test -w packages/shared && npm run test -w client"
```

- [ ] **Step 8: Verify scripts run (expect zero tests)**

```bash
npm run test
```

Expected: Vitest reports "No test files found" in both packages — exit code 0 for zero-matches is acceptable; if it fails, add `--passWithNoTests`.

- [ ] **Step 9: Commit**

```bash
git add package.json package-lock.json client/package.json client/vitest.config.ts client/src/test/setup.ts packages/shared/package.json packages/shared/vitest.config.ts
git commit -m "chore: add vitest + testing-library to client and shared

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 1 — Design tokens & primitives

### Task 1.1: Add Plex fonts + base CSS

**Files:**
- Modify: `client/index.html`
- Modify: `client/src/index.css`

- [ ] **Step 1: Add font links in `client/index.html` `<head>`**

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
```

- [ ] **Step 2: Replace body font + add CSS custom properties in `client/src/index.css`**

Replace file contents with:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  /* Chrome */
  --slate-900: #0f1418;
  --slate-800: #1c2126;
  --slate-700: #2a3138;

  /* Canvas */
  --paper: #f7f6f3;
  --surface: #ffffff;
  --ink: #14181c;
  --ink-muted: #5b6670;
  --hairline: #e3e0d9;

  /* Rails */
  --rail-mcb: #1d4ed8;
  --rail-rcbo: #7c3aed;
  --rail-rcd: #a78bfa;
  --rail-main: #b91c1c;
  --rail-spd: #d97706;

  /* Load status */
  --status-safe: #15803d;
  --status-warning: #b45309;
  --status-danger: #b91c1c;
  --status-inactive: #94a3b8;

  --accent-primary: var(--rail-mcb);
}

@layer base {
  html,
  body {
    font-family: 'IBM Plex Sans', system-ui, -apple-system, sans-serif;
    background: var(--paper);
    color: var(--ink);
  }

  code,
  .mono,
  [data-mono] {
    font-family: 'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace;
    font-variant-numeric: tabular-nums;
  }
}

@layer components {
  .btn {
    @apply inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed;
  }
  .btn-primary { @apply btn bg-[color:var(--rail-mcb)] text-white hover:brightness-110 focus-visible:ring-[color:var(--accent-primary)]; }
  .btn-secondary { @apply btn bg-white text-[color:var(--ink)] border border-[color:var(--hairline)] hover:bg-neutral-50; }
  .btn-danger { @apply btn bg-[color:var(--status-danger)] text-white hover:brightness-110; }
  .btn-ghost { @apply btn bg-transparent text-[color:var(--ink-muted)] hover:bg-black/5; }
  .btn-sm { @apply px-3 py-1.5 text-xs; }

  .input {
    @apply block w-full px-3 py-2 text-sm bg-white border border-[color:var(--hairline)] rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent-primary)];
  }

  .label { @apply block text-xs font-medium text-[color:var(--ink-muted)] mb-1; }

  .card-surface { @apply bg-[color:var(--surface)] border border-[color:var(--hairline)] rounded-md; }

  .hairline { @apply border-[color:var(--hairline)]; }

  .focus-ring { @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent-primary)] focus-visible:ring-offset-2; }
}

@media print {
  :root { --paper: #ffffff; }
  .no-print { display: none !important; }
  body { background: white; }
}
```

- [ ] **Step 3: Start dev server to verify fonts load**

```bash
npm run dev:client
```

Open `http://localhost:5173` and confirm body text renders in IBM Plex Sans (inspect Computed Font → `IBM Plex Sans`). Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add client/index.html client/src/index.css
git commit -m "feat(design): load IBM Plex fonts and base CSS tokens

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 1.2: Rewrite Tailwind tokens

**Files:**
- Modify: `client/tailwind.config.js`

- [ ] **Step 1: Replace `client/tailwind.config.js` contents**

```js
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Chrome
        'slate-chrome': {
          900: '#0f1418',
          800: '#1c2126',
          700: '#2a3138',
        },
        // Canvas
        paper: '#f7f6f3',
        surface: '#ffffff',
        ink: {
          DEFAULT: '#14181c',
          muted: '#5b6670',
        },
        hairline: '#e3e0d9',
        // Rails
        rail: {
          mcb: '#1d4ed8',
          rcbo: '#7c3aed',
          rcd: '#a78bfa',
          main: '#b91c1c',
          spd: '#d97706',
        },
        // Status
        status: {
          safe: '#15803d',
          warning: '#b45309',
          danger: '#b91c1c',
          inactive: '#94a3b8',
        },
        // Curated room swatches — used only by SwatchPicker / RoomDot
        room: {
          1: '#C83E3E',
          2: '#D97706',
          3: '#CA8A04',
          4: '#65A30D',
          5: '#0F766E',
          6: '#0891B2',
          7: '#2563EB',
          8: '#6D28D9',
          9: '#BE185D',
          10: '#525252',
          11: '#78716C',
          12: '#44403C',
        },
      },
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        xs: ['11px', '14px'],
        sm: ['13px', '18px'],
        base: ['15px', '22px'],
        lg: ['18px', '26px'],
        xl: ['22px', '30px'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
      },
    },
  },
  plugins: [],
};
```

- [ ] **Step 2: Verify build succeeds**

```bash
npm run typecheck && npm run build:client
```

Expected: both succeed without warnings. (Existing component code uses old `fuse-mcb`, `load-safe` class names that will break — these are replaced in later tasks. For now they will render as undefined tailwind classes but not block build.)

- [ ] **Step 3: Commit**

```bash
git add client/tailwind.config.js
git commit -m "feat(design): replace Tailwind tokens with industrial palette

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 1.3: Token test page (dev-only, throwaway)

**Files:**
- Create: `client/src/pages/__tokens.tsx` (not registered in routes; used for manual visual check only)

Skip creating this file unless Task 4.14 visual review fails. (Included here as a fallback affordance.) No commit for this optional task.

---

## Phase 2 — Shared pure logic (TDD)

### Task 2.1: `slot-capacity.ts` — pole-span + capacity math

**Files:**
- Create: `packages/shared/src/utils/slot-capacity.ts`
- Create: `packages/shared/src/utils/slot-capacity.test.ts`
- Modify: `packages/shared/src/utils/index.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/shared/src/utils/slot-capacity.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { usedSlots, remainingSlots, canFit, renderableSlots, type SlotFuse } from './slot-capacity.js';

const f = (slotNumber: number | null, poles = 1): SlotFuse => ({ slotNumber, poles });

describe('slot-capacity', () => {
  it('sums poles for used-slots', () => {
    expect(usedSlots([f(1, 1), f(2, 2), f(4, 3)])).toBe(6);
  });

  it('ignores fuses without a slot number', () => {
    expect(usedSlots([f(1, 1), f(null, 2)])).toBe(1);
  });

  it('computes remaining against capacity', () => {
    expect(remainingSlots([f(1, 1), f(2, 2)], 10)).toBe(7);
  });

  it('returns 0 remaining when at or over capacity', () => {
    expect(remainingSlots([f(1, 3), f(4, 3), f(7, 3), f(10, 1)], 10)).toBe(0);
    expect(remainingSlots([f(1, 3), f(4, 3), f(7, 3), f(10, 2)], 10)).toBe(0);
  });

  it('canFit respects poles', () => {
    expect(canFit([f(1, 5)], 10, 3)).toBe(true);
    expect(canFit([f(1, 8)], 10, 3)).toBe(false);
  });

  it('renders slots as an ordered fuse-or-empty array', () => {
    const fuses: SlotFuse[] = [f(1, 1), f(2, 3), f(5, 1)];
    const slots = renderableSlots(fuses, 6);
    expect(slots).toEqual([
      { kind: 'fuse', fuse: fuses[0], startSlot: 1, poles: 1 },
      { kind: 'fuse', fuse: fuses[1], startSlot: 2, poles: 3 },
      { kind: 'fuse', fuse: fuses[2], startSlot: 5, poles: 1 },
      { kind: 'empty', startSlot: 6, poles: 1 },
    ]);
  });

  it('marks legacy rows over capacity without throwing', () => {
    const slots = renderableSlots([f(1, 3), f(4, 3), f(7, 3), f(10, 3)], 10);
    // last fuse starts at slot 10 with 3 poles → extends past capacity
    expect(slots.at(-1)).toEqual({ kind: 'fuse', fuse: { slotNumber: 10, poles: 3 }, startSlot: 10, poles: 3 });
    // no 'empty' slots generated past capacity
    expect(slots.filter(s => s.kind === 'empty').length).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm run test -w packages/shared
```

Expected: FAIL with "cannot find module './slot-capacity.js'".

- [ ] **Step 3: Write implementation**

Create `packages/shared/src/utils/slot-capacity.ts`:
```ts
export interface SlotFuse {
  slotNumber: number | null;
  poles: number;
}

export interface FuseSlot<F extends SlotFuse> {
  kind: 'fuse';
  fuse: F;
  startSlot: number;
  poles: number;
}

export interface EmptySlot {
  kind: 'empty';
  startSlot: number;
  poles: 1;
}

export type RenderedSlot<F extends SlotFuse> = FuseSlot<F> | EmptySlot;

export function usedSlots(fuses: SlotFuse[]): number {
  return fuses.reduce((sum, f) => (f.slotNumber == null ? sum : sum + f.poles), 0);
}

export function remainingSlots(fuses: SlotFuse[], capacity: number): number {
  return Math.max(0, capacity - usedSlots(fuses));
}

export function canFit(fuses: SlotFuse[], capacity: number, newPoles: number): boolean {
  return remainingSlots(fuses, capacity) >= newPoles;
}

export function renderableSlots<F extends SlotFuse>(
  fuses: F[],
  capacity: number,
): RenderedSlot<F>[] {
  const placed = fuses
    .filter((f): f is F & { slotNumber: number } => f.slotNumber != null)
    .sort((a, b) => a.slotNumber - b.slotNumber);

  const out: RenderedSlot<F>[] = [];
  let cursor = 1;

  for (const fuse of placed) {
    while (cursor < fuse.slotNumber && cursor <= capacity) {
      out.push({ kind: 'empty', startSlot: cursor, poles: 1 });
      cursor += 1;
    }
    out.push({ kind: 'fuse', fuse, startSlot: fuse.slotNumber, poles: fuse.poles });
    cursor = fuse.slotNumber + fuse.poles;
  }

  while (cursor <= capacity) {
    out.push({ kind: 'empty', startSlot: cursor, poles: 1 });
    cursor += 1;
  }

  return out;
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm run test -w packages/shared
```

Expected: PASS (7 tests in slot-capacity).

- [ ] **Step 5: Export from `packages/shared/src/utils/index.ts`**

Add:
```ts
export * from './slot-capacity.js';
```

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/utils/slot-capacity.ts packages/shared/src/utils/slot-capacity.test.ts packages/shared/src/utils/index.ts
git commit -m "feat(shared): slot-capacity utilities with pole-span math

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 2.2: `dominant-room.ts` — > 50 % room calc for fuse cards

**Files:**
- Create: `packages/shared/src/utils/dominant-room.ts`
- Create: `packages/shared/src/utils/dominant-room.test.ts`
- Modify: `packages/shared/src/utils/index.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/shared/src/utils/dominant-room.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { dominantRoomId, type DominantRoomFuse } from './dominant-room.js';

const mkFuse = (partial: Partial<DominantRoomFuse> = {}): DominantRoomFuse => ({
  sockets: [],
  junctionBoxes: [],
  hardwiredDevices: [],
  ...partial,
});

describe('dominantRoomId', () => {
  it('returns null when fuse has no devices', () => {
    expect(dominantRoomId(mkFuse())).toBeNull();
  });

  it('returns null when no room dominates (≤ 50 %)', () => {
    const fuse = mkFuse({
      sockets: [
        { roomId: 'A', devices: [{ roomId: null }] },
        { roomId: 'B', devices: [{ roomId: null }] },
      ],
    });
    expect(dominantRoomId(fuse)).toBeNull();
  });

  it('returns roomId when one room > 50 %', () => {
    const fuse = mkFuse({
      sockets: [
        { roomId: 'A', devices: [{ roomId: null }, { roomId: null }] },
        { roomId: 'B', devices: [{ roomId: null }] },
      ],
    });
    expect(dominantRoomId(fuse)).toBe('A');
  });

  it('inherits room from socket when device.roomId is null', () => {
    const fuse = mkFuse({
      sockets: [{ roomId: 'LR', devices: [{ roomId: null }, { roomId: null }] }],
    });
    expect(dominantRoomId(fuse)).toBe('LR');
  });

  it('device.roomId overrides socket.roomId', () => {
    const fuse = mkFuse({
      sockets: [{ roomId: 'A', devices: [{ roomId: 'B' }] }],
    });
    expect(dominantRoomId(fuse)).toBe('B');
  });

  it('traverses junction-box sockets', () => {
    const fuse = mkFuse({
      junctionBoxes: [
        { roomId: null, sockets: [{ roomId: 'KIT', devices: [{ roomId: null }, { roomId: null }] }], devices: [] },
      ],
    });
    expect(dominantRoomId(fuse)).toBe('KIT');
  });

  it('counts junction-box-direct devices', () => {
    const fuse = mkFuse({
      junctionBoxes: [
        { roomId: 'JB-room', sockets: [], devices: [{ roomId: null }, { roomId: null }] },
      ],
    });
    expect(dominantRoomId(fuse)).toBe('JB-room');
  });

  it('counts hardwired devices on the fuse', () => {
    const fuse = mkFuse({
      hardwiredDevices: [{ roomId: 'HW' }, { roomId: 'HW' }, { roomId: 'OTHER' }],
    });
    expect(dominantRoomId(fuse)).toBe('HW');
  });
});
```

- [ ] **Step 2: Run test (fail)**

```bash
npm run test -w packages/shared
```

Expected: FAIL for dominant-room; slot-capacity still passes.

- [ ] **Step 3: Implement**

Create `packages/shared/src/utils/dominant-room.ts`:
```ts
interface DeviceLike {
  roomId: string | null;
}

interface SocketLike {
  roomId: string | null;
  devices: DeviceLike[];
}

interface JunctionBoxLike {
  roomId: string | null;
  sockets: SocketLike[];
  devices: DeviceLike[];
}

export interface DominantRoomFuse {
  sockets: SocketLike[];
  junctionBoxes: JunctionBoxLike[];
  hardwiredDevices: DeviceLike[];
}

export const DOMINANCE_THRESHOLD = 0.5;

export function dominantRoomId(fuse: DominantRoomFuse): string | null {
  const counts = new Map<string, number>();
  let total = 0;

  const bump = (roomId: string | null) => {
    if (!roomId) return;
    counts.set(roomId, (counts.get(roomId) ?? 0) + 1);
    total += 1;
  };

  for (const socket of fuse.sockets) {
    for (const device of socket.devices) {
      bump(device.roomId ?? socket.roomId);
    }
  }

  for (const jb of fuse.junctionBoxes) {
    for (const device of jb.devices) {
      bump(device.roomId ?? jb.roomId);
    }
    for (const socket of jb.sockets) {
      for (const device of socket.devices) {
        bump(device.roomId ?? socket.roomId ?? jb.roomId);
      }
    }
  }

  for (const device of fuse.hardwiredDevices) {
    bump(device.roomId);
  }

  if (total === 0) return null;

  let bestRoom: string | null = null;
  let bestCount = 0;
  for (const [roomId, count] of counts) {
    if (count > bestCount) {
      bestRoom = roomId;
      bestCount = count;
    }
  }

  return bestCount / total > DOMINANCE_THRESHOLD ? bestRoom : null;
}
```

- [ ] **Step 4: Run test (pass)**

```bash
npm run test -w packages/shared
```

Expected: PASS (all 8 dominant-room tests + slot-capacity).

- [ ] **Step 5: Export + commit**

Add to `packages/shared/src/utils/index.ts`:
```ts
export * from './dominant-room.js';
```

```bash
git add packages/shared/src/utils/dominant-room.ts packages/shared/src/utils/dominant-room.test.ts packages/shared/src/utils/index.ts
git commit -m "feat(shared): dominantRoomId traversal with >50% threshold

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 2.3: `swatch-migration.ts` — hex → curated swatch mapping

**Files:**
- Create: `packages/shared/src/utils/swatch-migration.ts`
- Create: `packages/shared/src/utils/swatch-migration.test.ts`
- Modify: `packages/shared/src/utils/index.ts`

- [ ] **Step 1: Write the failing test**

Create `packages/shared/src/utils/swatch-migration.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { ROOM_SWATCHES, nearestSwatch, migrateRoomColors } from './swatch-migration.js';

describe('ROOM_SWATCHES', () => {
  it('has exactly 12 entries', () => {
    expect(ROOM_SWATCHES).toHaveLength(12);
  });

  it('uses uppercase #RRGGBB format', () => {
    for (const hex of ROOM_SWATCHES) {
      expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    }
  });
});

describe('nearestSwatch', () => {
  it('maps identical hex to itself', () => {
    expect(nearestSwatch('#C83E3E')).toBe('#C83E3E');
  });

  it('maps close red to red swatch', () => {
    expect(nearestSwatch('#D22F2F')).toBe('#C83E3E');
  });

  it('maps gray to one of the gray swatches', () => {
    expect(['#525252', '#78716C', '#44403C']).toContain(nearestSwatch('#6B7280'));
  });

  it('handles lowercase input', () => {
    expect(nearestSwatch('#c83e3e')).toBe('#C83E3E');
  });

  it('returns first swatch for invalid hex', () => {
    expect(nearestSwatch('not-a-color')).toBe(ROOM_SWATCHES[0]);
  });
});

describe('migrateRoomColors', () => {
  it('maps rooms to their nearest swatch and returns a log', () => {
    const rooms = [
      { id: '1', name: 'Kitchen', color: '#FF00FF' },
      { id: '2', name: 'Bath', color: '#C83E3E' },
    ];
    const result = migrateRoomColors(rooms);

    expect(result.updates).toHaveLength(2);
    expect(result.updates[0]).toMatchObject({ id: '1', before: '#FF00FF', after: expect.stringMatching(/^#[0-9A-F]{6}$/) });
    expect(result.updates[1]).toMatchObject({ id: '2', before: '#C83E3E', after: '#C83E3E' });
    expect(result.migratedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
```

- [ ] **Step 2: Run test (fail)**

```bash
npm run test -w packages/shared
```

Expected: FAIL "cannot find module ./swatch-migration.js".

- [ ] **Step 3: Implement**

Create `packages/shared/src/utils/swatch-migration.ts`:
```ts
export const ROOM_SWATCHES = [
  '#C83E3E',
  '#D97706',
  '#CA8A04',
  '#65A30D',
  '#0F766E',
  '#0891B2',
  '#2563EB',
  '#6D28D9',
  '#BE185D',
  '#525252',
  '#78716C',
  '#44403C',
] as const;

export type RoomSwatch = (typeof ROOM_SWATCHES)[number];

const HEX_RE = /^#?([0-9a-fA-F]{6})$/;

function parseHex(hex: string): [number, number, number] | null {
  const match = HEX_RE.exec(hex.trim());
  if (!match) return null;
  const n = parseInt(match[1], 16);
  return [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn: h = (gn - bn) / d + (gn < bn ? 6 : 0); break;
      case gn: h = (bn - rn) / d + 2; break;
      default: h = (rn - gn) / d + 4; break;
    }
    h *= 60;
  }
  return [h, s, l];
}

function distance(a: [number, number, number], b: [number, number, number]): number {
  // Weighted HSL distance: hue matters most (3×), then saturation + lightness.
  // Treat achromatic inputs (saturation close to 0) as pure gray → use luminance only.
  const [ha, sa, la] = a;
  const [hb, sb, lb] = b;
  const grayA = sa < 0.08;
  const grayB = sb < 0.08;
  if (grayA && grayB) return Math.abs(la - lb) * 10;
  if (grayA || grayB) return Math.abs(la - lb) * 10 + Math.abs(sa - sb) * 5;
  let dh = Math.abs(ha - hb);
  if (dh > 180) dh = 360 - dh;
  return dh * 3 + Math.abs(sa - sb) * 50 + Math.abs(la - lb) * 30;
}

export function nearestSwatch(hex: string): RoomSwatch {
  const rgb = parseHex(hex);
  if (!rgb) return ROOM_SWATCHES[0];
  const hsl = rgbToHsl(...rgb);
  let best: RoomSwatch = ROOM_SWATCHES[0];
  let bestDist = Infinity;
  for (const swatch of ROOM_SWATCHES) {
    const srgb = parseHex(swatch)!;
    const shsl = rgbToHsl(...srgb);
    const d = distance(hsl, shsl);
    if (d < bestDist) {
      bestDist = d;
      best = swatch;
    }
  }
  return best;
}

export interface RoomColorUpdate {
  id: string;
  name: string;
  before: string;
  after: RoomSwatch;
}

export interface RoomColorMigrationLog {
  migratedAt: string;
  updates: RoomColorUpdate[];
}

export function migrateRoomColors(
  rooms: { id: string; name: string; color: string }[],
): RoomColorMigrationLog {
  return {
    migratedAt: new Date().toISOString(),
    updates: rooms.map(r => ({
      id: r.id,
      name: r.name,
      before: r.color,
      after: nearestSwatch(r.color),
    })),
  };
}
```

- [ ] **Step 4: Run test (pass)**

```bash
npm run test -w packages/shared
```

Expected: PASS all.

- [ ] **Step 5: Export + commit**

Add to `packages/shared/src/utils/index.ts`:
```ts
export * from './swatch-migration.js';
```

```bash
git add packages/shared/src/utils/swatch-migration.ts packages/shared/src/utils/swatch-migration.test.ts packages/shared/src/utils/index.ts
git commit -m "feat(shared): room color swatch migration with HSL nearest mapping

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 2.4: `templates.ts` + `seed-template.ts`

**Files:**
- Create: `packages/shared/src/constants/templates.ts`
- Create: `packages/shared/src/utils/seed-template.ts`
- Create: `packages/shared/src/utils/seed-template.test.ts`
- Modify: `packages/shared/src/constants/index.ts`
- Modify: `packages/shared/src/utils/index.ts`

- [ ] **Step 1: Write failing test**

Create `packages/shared/src/utils/seed-template.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { NORWEGIAN_HOUSEHOLD_TEMPLATE, BLANK_TEMPLATE } from '../constants/templates.js';
import { expandTemplate } from './seed-template.js';

describe('expandTemplate', () => {
  it('BLANK yields zero rows, zero fuses', () => {
    const p = expandTemplate(BLANK_TEMPLATE);
    expect(p.rows).toHaveLength(0);
    expect(p.fuses).toHaveLength(0);
  });

  it('Norwegian household yields 12 rows and ≥ 14 typical fuses', () => {
    const p = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    expect(p.rows).toHaveLength(12);
    expect(p.fuses.length).toBeGreaterThanOrEqual(14);
  });

  it('Norwegian fuses sit in valid rows (position within template)', () => {
    const p = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    for (const fuse of p.fuses) {
      expect(p.rows.some(r => r.position === fuse.rowPosition)).toBe(true);
      expect(fuse.slotNumber).toBeGreaterThanOrEqual(1);
      expect(fuse.poles).toBeGreaterThanOrEqual(1);
    }
  });

  it('applies main breaker defaults', () => {
    const p = expandTemplate(NORWEGIAN_HOUSEHOLD_TEMPLATE);
    expect(p.mainBreakerAmperage).toBe(63);
    expect(p.mainBreakerPoles).toBe(3);
  });
});
```

- [ ] **Step 2: Run test (fail)**

```bash
npm run test -w packages/shared
```

Expected: FAIL "cannot find module".

- [ ] **Step 3: Create template constants**

Create `packages/shared/src/constants/templates.ts`:
```ts
import type { FuseType } from '../types/index.js';

export interface PanelTemplate {
  id: string;
  label: string;
  description: string;
  mainBreakerAmperage: number | null;
  mainBreakerPoles: number;
  rows: PanelTemplateRow[];
  fuses: PanelTemplateFuse[];
}

export interface PanelTemplateRow {
  position: number;
  label: string | null;
  maxFuses: number;
}

export interface PanelTemplateFuse {
  rowPosition: number;
  slotNumber: number;
  poles: number;
  amperage: number;
  type: FuseType;
  curveType?: 'B' | 'C' | 'D';
  label: string;
}

export const BLANK_TEMPLATE: PanelTemplate = {
  id: 'blank',
  label: 'Blank panel',
  description: 'Empty panel. Add rows and fuses yourself.',
  mainBreakerAmperage: null,
  mainBreakerPoles: 2,
  rows: [],
  fuses: [],
};

export const NORWEGIAN_HOUSEHOLD_TEMPLATE: PanelTemplate = {
  id: 'no-household-12row',
  label: 'Norwegian 12-row household (NEK 400)',
  description: '3-phase 63 A main, 12 rows of 10 slots, typical residential circuits pre-placed.',
  mainBreakerAmperage: 63,
  mainBreakerPoles: 3,
  rows: Array.from({ length: 12 }, (_, i) => ({
    position: i + 1,
    label: `Row ${i + 1}`,
    maxFuses: 10,
  })),
  fuses: [
    // Row 1: service / SPD
    { rowPosition: 1, slotNumber: 1, poles: 3, amperage: 63, type: 'MAIN', label: 'Hovedbryter' },
    { rowPosition: 1, slotNumber: 4, poles: 3, amperage: 40, type: 'SPD', label: 'Overspenningsvern' },
    // Row 2: kitchen
    { rowPosition: 2, slotNumber: 1, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Kjøkken stikk' },
    { rowPosition: 2, slotNumber: 2, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Stekeovn' },
    { rowPosition: 2, slotNumber: 3, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Oppvaskmaskin' },
    { rowPosition: 2, slotNumber: 4, poles: 1, amperage: 10, type: 'RCBO', curveType: 'C', label: 'Kjøleskap' },
    // Row 3: bath / laundry / water
    { rowPosition: 3, slotNumber: 1, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Bad' },
    { rowPosition: 3, slotNumber: 2, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Vaskemaskin' },
    { rowPosition: 3, slotNumber: 3, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Tørketrommel' },
    { rowPosition: 3, slotNumber: 4, poles: 2, amperage: 16, type: 'RCBO', curveType: 'C', label: 'VVB' },
    // Row 4: heating / heat pump
    { rowPosition: 4, slotNumber: 1, poles: 1, amperage: 10, type: 'RCBO', curveType: 'C', label: 'Varmepumpe' },
    { rowPosition: 4, slotNumber: 2, poles: 1, amperage: 10, type: 'RCBO', curveType: 'C', label: 'Gulvvarme' },
    // Rows 5-6: lighting per floor
    { rowPosition: 5, slotNumber: 1, poles: 1, amperage: 10, type: 'MCB', curveType: 'B', label: 'Lys 1. etasje' },
    { rowPosition: 6, slotNumber: 1, poles: 1, amperage: 10, type: 'MCB', curveType: 'B', label: 'Lys 2. etasje' },
    // Rows 7-8: outdoor / garage / EV
    { rowPosition: 7, slotNumber: 1, poles: 3, amperage: 32, type: 'RCBO', curveType: 'C', label: 'Elbillader' },
    { rowPosition: 8, slotNumber: 1, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Utelys / garasje' },
  ],
};

export const ALL_TEMPLATES: PanelTemplate[] = [NORWEGIAN_HOUSEHOLD_TEMPLATE, BLANK_TEMPLATE];
```

- [ ] **Step 4: Create seed-template utility**

Create `packages/shared/src/utils/seed-template.ts`:
```ts
import type { PanelTemplate, PanelTemplateFuse, PanelTemplateRow } from '../constants/templates.js';

export interface ExpandedTemplate {
  mainBreakerAmperage: number | null;
  mainBreakerPoles: number;
  rows: PanelTemplateRow[];
  fuses: PanelTemplateFuse[];
}

export function expandTemplate(template: PanelTemplate): ExpandedTemplate {
  return {
    mainBreakerAmperage: template.mainBreakerAmperage,
    mainBreakerPoles: template.mainBreakerPoles,
    rows: [...template.rows],
    fuses: [...template.fuses],
  };
}
```

- [ ] **Step 5: Run tests (pass)**

```bash
npm run test -w packages/shared
```

- [ ] **Step 6: Export from indexes**

In `packages/shared/src/constants/index.ts` add:
```ts
export * from './templates.js';
```

In `packages/shared/src/utils/index.ts` add:
```ts
export * from './seed-template.js';
```

- [ ] **Step 7: Commit**

```bash
git add packages/shared/src/constants/templates.ts packages/shared/src/constants/index.ts packages/shared/src/utils/seed-template.ts packages/shared/src/utils/seed-template.test.ts packages/shared/src/utils/index.ts
git commit -m "feat(shared): NEK household template and seed expander

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 3 — Chrome

### Task 3.1: Sidebar re-skin

**Files:**
- Modify: `client/src/components/layout/AppShell.tsx`

- [ ] **Step 1: Read current file to understand structure**

```bash
npm run dev:client   # keep running for live verification
```
Then inspect `client/src/components/layout/AppShell.tsx` for its nav-item markup.

- [ ] **Step 2: Replace sidebar styling**

Restyle so:
- Container: `bg-slate-chrome-900 text-white w-60 border-r border-slate-chrome-700 flex flex-col`
- Brand block: monochrome lightning `⚡` (or the existing Lucide `Zap` with stroke-white), text `FuseMapper` in Plex Sans Medium 15px, tagline removed.
- Nav items: 40px tall, `data-[active=true]:bg-transparent data-[active=true]:text-white before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[3px] before:bg-[color:var(--accent-primary)] data-[active=false]:before:hidden`, inactive `text-slate-400`. Replace any blue-fill active style with the left accent bar.
- Footer: `<span className="mono text-xs text-slate-500 p-4">v1.0.0</span>`

Do not change the AppShell API — the page children render region stays the same.

- [ ] **Step 3: Manual verify (live dev)**

Open `http://localhost:5173` → dashboard. Confirm sidebar renders slate-900 with left-accent bar on Dashboard. Confirm Rooms/Settings switch changes the accent bar target.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/layout/AppShell.tsx
git commit -m "feat(chrome): restyle sidebar with slate palette and left-accent active bar

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 3.2: Page header pattern

**Files:**
- Create: `client/src/components/layout/PageHeader.tsx`
- Modify: `client/src/pages/Dashboard.tsx`, `RoomsPage.tsx`, `SettingsPage.tsx`

- [ ] **Step 1: Create `PageHeader.tsx`**

```tsx
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <header className="h-16 bg-paper flex items-center justify-between px-8 border-b border-hairline">
      <div>
        <h1 className="text-xl font-semibold text-ink leading-none">{title}</h1>
        {subtitle ? <p className="text-xs text-ink-muted mt-1">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}
```

- [ ] **Step 2: Use it in Dashboard / Rooms / Settings**

Replace each page's current header block with `<PageHeader title="…" subtitle="…" action={…} />`. Move the primary `+` button to `action`.

- [ ] **Step 3: Manual verify**

All three pages should now have identical chrome-height headers.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/layout/PageHeader.tsx client/src/pages/Dashboard.tsx client/src/pages/RoomsPage.tsx client/src/pages/SettingsPage.tsx
git commit -m "feat(chrome): unify page headers

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 4 — Panel view core

### Task 4.1: `useBreakpoint` hook

**Files:**
- Create: `client/src/hooks/useBreakpoint.ts`
- Create: `client/src/hooks/useBreakpoint.test.tsx`
- Modify: `client/src/hooks/index.ts`

- [ ] **Step 1: Failing test**

Create `client/src/hooks/useBreakpoint.test.tsx`:
```tsx
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBreakpoint } from './useBreakpoint';

function resizeTo(w: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: w });
  window.dispatchEvent(new Event('resize'));
}

describe('useBreakpoint', () => {
  beforeEach(() => { resizeTo(1280); });

  it('reports desktop at ≥ 1024', () => {
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('desktop');
  });

  it('reports tablet between 600 and 1023', () => {
    resizeTo(1023);
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('tablet');
  });

  it('reports phone under 600', () => {
    resizeTo(500);
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('phone');
  });

  it('reacts to resize', () => {
    const { result } = renderHook(() => useBreakpoint());
    expect(result.current).toBe('desktop');
    act(() => resizeTo(800));
    expect(result.current).toBe('tablet');
  });
});
```

- [ ] **Step 2: Fail**

```bash
npm run test -w client
```

- [ ] **Step 3: Implement**

Create `client/src/hooks/useBreakpoint.ts`:
```ts
import { useEffect, useState } from 'react';

export type Breakpoint = 'desktop' | 'tablet' | 'phone';

function compute(width: number): Breakpoint {
  if (width >= 1024) return 'desktop';
  if (width >= 600) return 'tablet';
  return 'phone';
}

export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(() =>
    typeof window === 'undefined' ? 'desktop' : compute(window.innerWidth),
  );
  useEffect(() => {
    const handler = () => setBp(compute(window.innerWidth));
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);
  return bp;
}
```

- [ ] **Step 4: Pass + export + commit**

```bash
npm run test -w client
```
Add `export * from './useBreakpoint';` to `client/src/hooks/index.ts`.
```bash
git add client/src/hooks/useBreakpoint.ts client/src/hooks/useBreakpoint.test.tsx client/src/hooks/index.ts
git commit -m "feat(hooks): useBreakpoint desktop/tablet/phone

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.2: `expandedRow` store

**Files:**
- Create: `client/src/stores/expandedRow.ts`

- [ ] **Step 1: Implement (no test needed; trivial zustand)**

```ts
import { create } from 'zustand';

interface ExpandedRowState {
  expandedRowId: string | null;
  expandAll: boolean;
  toggle: (rowId: string) => void;
  expand: (rowId: string) => void;
  collapse: () => void;
  setExpandAll: (v: boolean) => void;
}

export const useExpandedRow = create<ExpandedRowState>(set => ({
  expandedRowId: null,
  expandAll: false,
  toggle: rowId => set(s => ({
    expandedRowId: s.expandedRowId === rowId ? null : rowId,
    expandAll: false,
  })),
  expand: rowId => set({ expandedRowId: rowId, expandAll: false }),
  collapse: () => set({ expandedRowId: null }),
  setExpandAll: v => set({ expandAll: v }),
}));
```

- [ ] **Step 2: Commit**

```bash
git add client/src/stores/expandedRow.ts
git commit -m "feat(stores): expandedRow one-at-a-time store

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.3: `LoadBar` primitive

**Files:**
- Create: `client/src/components/ui/LoadBar.tsx`
- Create: `client/src/components/ui/LoadBar.test.tsx`

- [ ] **Step 1: Failing test**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LoadBar } from './LoadBar';

describe('LoadBar', () => {
  it('renders width proportional to percent', () => {
    render(<LoadBar percent={42} status="safe" aria-label="load" />);
    const fill = screen.getByLabelText('load').querySelector('[data-role=fill]') as HTMLElement;
    expect(fill.style.width).toBe('42%');
  });

  it('clamps over-100 percent to 100 width (overflow styling on container)', () => {
    render(<LoadBar percent={140} status="danger" aria-label="overload" />);
    const fill = screen.getByLabelText('overload').querySelector('[data-role=fill]') as HTMLElement;
    expect(fill.style.width).toBe('100%');
  });

  it('uses status color class', () => {
    const { rerender } = render(<LoadBar percent={10} status="safe" aria-label="x" />);
    const fill = () => screen.getByLabelText('x').querySelector('[data-role=fill]') as HTMLElement;
    expect(fill().className).toMatch(/bg-status-safe/);
    rerender(<LoadBar percent={95} status="danger" aria-label="x" />);
    expect(fill().className).toMatch(/bg-status-danger/);
  });
});
```

- [ ] **Step 2: Fail**

```bash
npm run test -w client
```

- [ ] **Step 3: Implement**

```tsx
import clsx from 'clsx';

export type LoadStatus = 'safe' | 'warning' | 'danger' | 'inactive';

interface LoadBarProps {
  percent: number;
  status: LoadStatus;
  'aria-label'?: string;
  className?: string;
}

const statusBg: Record<LoadStatus, string> = {
  safe: 'bg-status-safe',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  inactive: 'bg-status-inactive',
};

export function LoadBar({ percent, status, className, ...rest }: LoadBarProps) {
  const fillWidth = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="meter"
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={clsx('relative w-full h-1.5 bg-hairline/60 overflow-hidden', className)}
      {...rest}
    >
      <div
        data-role="fill"
        style={{ width: `${fillWidth}%` }}
        className={clsx('absolute inset-y-0 left-0 transition-[width] duration-300 ease-out', statusBg[status])}
      />
    </div>
  );
}
```

- [ ] **Step 4: Install clsx if missing**

```bash
npm install -w client clsx
```

- [ ] **Step 5: Pass + commit**

```bash
npm run test -w client
git add client/src/components/ui/LoadBar.tsx client/src/components/ui/LoadBar.test.tsx client/package.json
git commit -m "feat(ui): LoadBar primitive with status-tinted fill

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.4: `StatusChip` primitive

**Files:**
- Create: `client/src/components/ui/StatusChip.tsx`
- Create: `client/src/components/ui/StatusChip.test.tsx`

- [ ] **Step 1: Failing test**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StatusChip } from './StatusChip';

describe('StatusChip', () => {
  it('renders ⚠ for danger status', () => {
    render(<StatusChip percent={95} status="danger" totalKw={3.1} />);
    expect(screen.getByText(/⚠/)).toBeInTheDocument();
    expect(screen.getByText(/95%/)).toBeInTheDocument();
    expect(screen.getByText(/3\.1 kW/)).toBeInTheDocument();
  });

  it('renders ◐ half-moon for warning', () => {
    render(<StatusChip percent={75} status="warning" totalKw={2.5} />);
    expect(screen.getByText('◐')).toBeInTheDocument();
  });

  it('renders no glyph for safe', () => {
    const { container } = render(<StatusChip percent={10} status="safe" totalKw={0.5} />);
    expect(container.textContent).not.toMatch(/⚠|◐/);
  });
});
```

- [ ] **Step 2: Implement**

```tsx
import clsx from 'clsx';
import type { LoadStatus } from './LoadBar';

interface StatusChipProps {
  percent: number;
  status: LoadStatus;
  totalKw: number;
  className?: string;
}

const statusText: Record<LoadStatus, string> = {
  safe: 'text-status-safe',
  warning: 'text-status-warning',
  danger: 'text-status-danger',
  inactive: 'text-status-inactive',
};

const statusGlyph: Record<LoadStatus, string | null> = {
  safe: null,
  warning: '◐',
  danger: '⚠',
  inactive: null,
};

export function StatusChip({ percent, status, totalKw, className }: StatusChipProps) {
  return (
    <span className={clsx('mono text-xs inline-flex items-center gap-1', statusText[status], className)}>
      {statusGlyph[status] ? <span aria-hidden>{statusGlyph[status]}</span> : null}
      <span>{totalKw.toFixed(1)} kW</span>
      <span>·</span>
      <span>{Math.round(percent)}%</span>
    </span>
  );
}
```

- [ ] **Step 3: Pass + commit**

```bash
npm run test -w client
git add client/src/components/ui/StatusChip.tsx client/src/components/ui/StatusChip.test.tsx
git commit -m "feat(ui): StatusChip with colorblind-safe glyph redundancy

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.5: `Breadcrumb` primitive

**Files:**
- Create: `client/src/components/ui/Breadcrumb.tsx`

- [ ] **Step 1: Implement (no test; trivial)**

```tsx
import { Link } from 'react-router-dom';
import { ChevronRight, ArrowLeft } from 'lucide-react';

export interface BreadcrumbSegment {
  label: string;
  to?: string;
}

interface BreadcrumbProps {
  segments: BreadcrumbSegment[];
  onBack?: () => void;
}

export function Breadcrumb({ segments, onBack }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="mono text-sm text-ink-muted flex items-center gap-2">
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Back" className="p-1 hover:text-ink focus-ring rounded">
          <ArrowLeft size={16} />
        </button>
      ) : null}
      {segments.map((seg, i) => (
        <span key={`${seg.label}-${i}`} className="flex items-center gap-2">
          {seg.to ? (
            <Link to={seg.to} className="hover:text-ink underline-offset-2 hover:underline">
              {seg.label}
            </Link>
          ) : (
            <span className="text-ink">{seg.label}</span>
          )}
          {i < segments.length - 1 ? <ChevronRight size={12} className="text-slate-400" aria-hidden /> : null}
        </span>
      ))}
    </nav>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add client/src/components/ui/Breadcrumb.tsx
git commit -m "feat(ui): Breadcrumb primitive

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.6: `StickyStatusBar` composite

**Files:**
- Create: `client/src/components/ui/StickyStatusBar.tsx`

- [ ] **Step 1: Implement**

```tsx
import type { ReactNode } from 'react';
import { Breadcrumb, type BreadcrumbSegment } from './Breadcrumb';
import { StatusChip } from './StatusChip';
import type { LoadStatus } from './LoadBar';
import { Settings, Printer } from 'lucide-react';

interface StickyStatusBarProps {
  segments: BreadcrumbSegment[];
  onBack?: () => void;
  /** 'main' for root panels, 'feed' for sub-panels. */
  mainChipKind: 'main' | 'feed' | 'missing';
  mainChipText: string; // e.g. "MAIN 50A · 3P" or "FEED 40A · Main/Row 2/#5" or "MAIN — set"
  onOpenPanelSettings: () => void;
  onPrint: () => void;
  /** Omit when mainChipKind==='missing' */
  totalKw?: number;
  maxKw?: number;
  loadPercent?: number;
  loadStatus?: LoadStatus;
  overloadedCount?: number;
  warningCount?: number;
  rightExtra?: ReactNode;
}

const railByKind: Record<StickyStatusBarProps['mainChipKind'], string> = {
  main: 'bg-rail-main',
  feed: 'bg-rail-rcbo',
  missing: 'bg-status-inactive',
};

export function StickyStatusBar(props: StickyStatusBarProps) {
  const {
    segments, onBack,
    mainChipKind, mainChipText, onOpenPanelSettings, onPrint,
    totalKw, maxKw, loadPercent, loadStatus,
    overloadedCount = 0, warningCount = 0,
    rightExtra,
  } = props;

  const showLoad = mainChipKind !== 'missing' && totalKw != null && maxKw != null && loadPercent != null && loadStatus;

  return (
    <div className="sticky top-0 z-20 bg-paper border-b border-hairline h-14 flex items-center gap-6 px-8">
      <Breadcrumb segments={segments} onBack={onBack} />
      <button
        type="button"
        onClick={onOpenPanelSettings}
        className="mono text-sm inline-flex items-center gap-2 hover:text-ink focus-ring rounded px-2 py-1"
      >
        <span className={`w-1 h-4 rounded-sm ${railByKind[mainChipKind]}`} aria-hidden />
        {mainChipText}
      </button>
      {showLoad ? (
        <div className="flex items-center gap-2">
          <StatusChip percent={loadPercent!} status={loadStatus!} totalKw={totalKw!} />
          <span className="mono text-xs text-ink-muted">/ {maxKw!.toFixed(1)} kW</span>
        </div>
      ) : null}
      <div className="flex items-center gap-3 text-xs">
        {overloadedCount > 0 && (
          <span className="text-status-danger mono" aria-label={`${overloadedCount} overloaded`}>
            ⚠ {overloadedCount} overloaded
          </span>
        )}
        {warningCount > 0 && (
          <span className="text-status-warning mono" aria-label={`${warningCount} warning`}>
            ◐ {warningCount} warning
          </span>
        )}
      </div>
      <div className="ml-auto flex items-center gap-2">
        {rightExtra}
        <button type="button" onClick={onPrint} aria-label="Print panel" className="btn-ghost btn-sm"><Printer size={16} /></button>
        <button type="button" onClick={onOpenPanelSettings} aria-label="Panel settings" className="btn-ghost btn-sm"><Settings size={16} /></button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit (no test; visual composite — verified at Task 4.13 integration)**

```bash
git add client/src/components/ui/StickyStatusBar.tsx
git commit -m "feat(ui): StickyStatusBar composite

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.7: `DinPill` primitive

**Files:**
- Create: `client/src/components/ui/DinPill.tsx`
- Create: `client/src/components/ui/DinPill.test.tsx`

- [ ] **Step 1: Failing test**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DinPill } from './DinPill';

describe('DinPill', () => {
  it('renders circuit number for a fuse pill', () => {
    render(<DinPill kind="fuse" circuitNumber={5} slotWidth={1} railColor="rail-mcb" status="safe" label="Test" />);
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('shows ⚠ icon for danger status', () => {
    render(<DinPill kind="fuse" circuitNumber={3} slotWidth={1} railColor="rail-rcbo" status="danger" label="Overload" />);
    expect(screen.getByText('⚠')).toBeInTheDocument();
  });

  it('renders empty pill with dashed style', () => {
    const { container } = render(<DinPill kind="empty" circuitNumber={7} slotWidth={1} />);
    expect(container.firstChild).toHaveClass('border-dashed');
  });

  it('applies slotWidth as flex basis', () => {
    const { container } = render(<DinPill kind="fuse" circuitNumber={1} slotWidth={3} railColor="rail-main" status="safe" label="Main" />);
    expect((container.firstChild as HTMLElement).style.flexGrow).toBe('3');
  });
});
```

- [ ] **Step 2: Implement**

```tsx
import clsx from 'clsx';
import type { LoadStatus } from './LoadBar';

export type RailColor = 'rail-mcb' | 'rail-rcbo' | 'rail-rcd' | 'rail-main' | 'rail-spd';

interface FusePillProps {
  kind: 'fuse';
  circuitNumber: number;
  slotWidth: number;
  railColor: RailColor;
  status: LoadStatus;
  label: string;
  loadPercent?: number;
  onClick?: () => void;
  isDropTarget?: boolean;
}

interface EmptyPillProps {
  kind: 'empty';
  circuitNumber: number;
  slotWidth: 1;
  onClick?: () => void;
}

type DinPillProps = FusePillProps | EmptyPillProps;

const railBg: Record<RailColor, string> = {
  'rail-mcb': 'bg-rail-mcb',
  'rail-rcbo': 'bg-rail-rcbo',
  'rail-rcd': 'bg-rail-rcd',
  'rail-main': 'bg-rail-main',
  'rail-spd': 'bg-rail-spd',
};

const fillByStatus: Record<LoadStatus, string> = {
  safe: 'bg-status-safe/40',
  warning: 'bg-status-warning/40',
  danger: 'bg-status-danger/60',
  inactive: 'bg-status-inactive/30',
};

export function DinPill(props: DinPillProps) {
  if (props.kind === 'empty') {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label={`Empty slot ${props.circuitNumber}`}
        onClick={props.onClick}
        style={{ flexGrow: 1, flexBasis: 0 }}
        className="h-7 border border-dashed border-slate-300 rounded-sm mx-0.5 flex items-center justify-center mono text-xs text-slate-400 focus-ring"
      >
        {props.circuitNumber}
      </div>
    );
  }
  const { circuitNumber, slotWidth, railColor, status, label, onClick, isDropTarget } = props;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={`Circuit ${circuitNumber}: ${label}`}
      style={{ flexGrow: slotWidth, flexBasis: 0 }}
      className={clsx(
        'relative h-7 rounded-sm mx-0.5 focus-ring text-white flex items-center justify-center overflow-hidden',
        railBg[railColor],
        isDropTarget && 'ring-2 ring-white ring-offset-1',
      )}
      data-drop-target="din-pill"
    >
      <span className={clsx('absolute inset-x-0 bottom-0 h-[40%] transition-colors duration-300', fillByStatus[status])} />
      <span className="relative mono text-xs font-medium flex items-center gap-1">
        {status === 'danger' && <span aria-hidden>⚠</span>}
        {circuitNumber}
      </span>
      {slotWidth > 1 && (
        <span className="absolute inset-y-1 left-0 w-px bg-white/20" aria-hidden />
      )}
    </button>
  );
}
```

- [ ] **Step 3: Pass + commit**

```bash
npm run test -w client
git add client/src/components/ui/DinPill.tsx client/src/components/ui/DinPill.test.tsx
git commit -m "feat(ui): DinPill primitive with pole-span + status fill

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.8: `DinRailStrip`

**Files:**
- Create: `client/src/components/ui/DinRailStrip.tsx`

- [ ] **Step 1: Implement (no test; thin composition over DinPill + renderableSlots from shared)**

```tsx
import { renderableSlots, type SlotFuse } from '@fusemapper/shared';
import { DinPill, type RailColor } from './DinPill';
import type { LoadStatus } from './LoadBar';

export interface StripFuse extends SlotFuse {
  id: string;
  label: string;
  type: 'MCB' | 'RCBO' | 'RCD' | 'MAIN' | 'SPD' | 'DIN_DEVICE';
  loadPercent: number;
  loadStatus: LoadStatus;
}

interface DinRailStripProps {
  capacity: number;
  fuses: StripFuse[];
  onPillClick?: (fuseId: string) => void;
  onEmptyClick?: (slot: number) => void;
}

const railByType: Record<StripFuse['type'], RailColor> = {
  MCB: 'rail-mcb',
  RCBO: 'rail-rcbo',
  RCD: 'rail-rcd',
  MAIN: 'rail-main',
  SPD: 'rail-spd',
  DIN_DEVICE: 'rail-mcb',
};

export function DinRailStrip({ capacity, fuses, onPillClick, onEmptyClick }: DinRailStripProps) {
  const slots = renderableSlots(fuses, capacity);
  return (
    <div className="flex items-stretch w-full" role="group" aria-label="DIN rail">
      {slots.map((slot, i) => (
        slot.kind === 'fuse' ? (
          <DinPill
            key={`f-${slot.fuse.id}`}
            kind="fuse"
            circuitNumber={slot.startSlot}
            slotWidth={slot.poles}
            railColor={railByType[slot.fuse.type]}
            status={slot.fuse.loadStatus}
            label={slot.fuse.label}
            loadPercent={slot.fuse.loadPercent}
            onClick={() => onPillClick?.(slot.fuse.id)}
          />
        ) : (
          <DinPill
            key={`e-${slot.startSlot}-${i}`}
            kind="empty"
            circuitNumber={slot.startSlot}
            slotWidth={1}
            onClick={() => onEmptyClick?.(slot.startSlot)}
          />
        )
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add client/src/components/ui/DinRailStrip.tsx
git commit -m "feat(ui): DinRailStrip composition

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.9: `RowCollapsed`

**Files:**
- Create: `client/src/components/panel/RowCollapsed.tsx`

- [ ] **Step 1: Implement**

```tsx
import { ChevronRight, Pencil } from 'lucide-react';
import { DinRailStrip, type StripFuse } from '../ui/DinRailStrip';

interface RowCollapsedProps {
  rowId: string;
  rowLabel: string;
  capacity: number;
  usedSlots: number;
  fuses: StripFuse[];
  totalKw: number;
  overloadedCount: number;
  onExpand: () => void;
  onEdit: () => void;
  onPillClick: (fuseId: string) => void;
  onEmptyClick: (slot: number) => void;
}

export function RowCollapsed({
  rowLabel, capacity, usedSlots, fuses, totalKw, overloadedCount,
  onExpand, onEdit, onPillClick, onEmptyClick,
}: RowCollapsedProps) {
  return (
    <div className="flex items-center gap-4 h-12 px-2 bg-surface border-b border-hairline last:border-b-0">
      <button type="button" onClick={onExpand} aria-label={`Expand ${rowLabel}`} className="btn-ghost btn-sm">
        <ChevronRight size={16} />
      </button>
      <div className="w-32 shrink-0 flex items-baseline gap-2">
        <span className="text-base font-medium text-ink">{rowLabel}</span>
        <span className="mono text-xs text-ink-muted">{usedSlots} / {capacity} slots</span>
      </div>
      <div className="flex-1 min-w-0">
        <DinRailStrip capacity={capacity} fuses={fuses} onPillClick={onPillClick} onEmptyClick={onEmptyClick} />
      </div>
      <div className="w-40 shrink-0 flex items-center justify-end gap-3">
        <span className="mono text-sm text-ink-muted">{totalKw.toFixed(1)} kW</span>
        {overloadedCount > 0 && (
          <span className="mono text-xs text-status-danger" aria-label={`${overloadedCount} overloaded`}>
            ⚠ {overloadedCount}
          </span>
        )}
        <button type="button" onClick={onEdit} aria-label={`Edit ${rowLabel}`} className="btn-ghost btn-sm">
          <Pencil size={14} />
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add client/src/components/panel/RowCollapsed.tsx
git commit -m "feat(panel): RowCollapsed with DIN rail strip and counts

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.10: `RowExpanded` polishing

**Files:**
- Modify: `client/src/components/panel/RowNode.tsx`
- Create: `client/src/components/panel/RowExpanded.tsx`

- [ ] **Step 1: Extract expanded contents from current `RowNode.tsx` into `RowExpanded.tsx`**

Move the existing row header + fuse grid + add-load JSX from `RowNode.tsx` into a new `RowExpanded` component with the same outer props. Replace current fuse-grid styling:
- Remove soft shadow classes (`shadow-sm`); use `card-surface` + `border-hairline` instead of `rounded-xl`.
- Replace pastel backgrounds with `bg-surface`.
- Recolor connection rails to use `border-hairline`.

- [ ] **Step 2: Leave `RowNode.tsx` as a thin wrapper that picks RowCollapsed vs RowExpanded based on `useExpandedRow` store**

```tsx
import { useExpandedRow } from '@/stores/expandedRow';
import { RowCollapsed } from './RowCollapsed';
import { RowExpanded } from './RowExpanded';

// … map existing RowNode props to whichever of the two components
```

- [ ] **Step 3: Manual dev verify**

Confirm expanding/collapsing a row via the chevron swaps the component, and "Expand all" (existing header button) still works by driving `useExpandedRow.setExpandAll(true)`.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/panel/RowNode.tsx client/src/components/panel/RowExpanded.tsx
git commit -m "feat(panel): split RowNode into RowCollapsed/RowExpanded

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.11: Fuse card redesign

**Files:**
- Modify: `client/src/components/panel/FuseNode.tsx`

- [ ] **Step 1: Read current file to locate markup to replace**

`client/src/components/panel/FuseNode.tsx`.

- [ ] **Step 2: Replace card with new layout**

Reference JSX (adapt to existing FuseNode props; reuse current event handlers and modal wiring):

```tsx
import { Link } from 'react-router-dom';
import { Settings as SettingsIcon } from 'lucide-react';
import clsx from 'clsx';
import type { FuseWithSockets, Room } from '@fusemapper/shared';
import { calculateLoad } from '@fusemapper/shared';
import { LoadBar } from '@/components/ui/LoadBar';
import { StatusChip } from '@/components/ui/StatusChip';
import { useDominantRoom } from '@/hooks/useDominantRoom';

interface FuseNodeProps {
  fuse: FuseWithSockets;
  rooms: Room[];
  onOpenSettings: () => void;
  readOnly?: boolean;
  onJump?: () => void;
}

const railByType: Record<string, string> = {
  MCB: 'bg-rail-mcb', RCBO: 'bg-rail-rcbo', RCD: 'bg-rail-rcd',
  MAIN: 'bg-rail-main', SPD: 'bg-rail-spd', DIN_DEVICE: 'bg-rail-mcb',
};

export function FuseNode({ fuse, rooms, onOpenSettings, readOnly, onJump }: FuseNodeProps) {
  const load = calculateLoad({
    fuseId: fuse.id,
    amperage: fuse.amperage,
    sockets: fuse.sockets ?? [],
    junctionBoxes: fuse.junctionBoxes ?? [],
    hardwiredDevices: fuse.hardwiredDevices ?? [],
  });
  const dominantId = useDominantRoom(fuse);
  const dominantRoom = dominantId ? rooms.find(r => r.id === dominantId) : null;
  const hasDevices = load.totalWattage > 0;

  return (
    <article
      onClick={readOnly ? onJump : undefined}
      className={clsx(
        'relative w-48 card-surface flex flex-col overflow-hidden',
        !fuse.isActive && 'opacity-40',
        readOnly && 'cursor-pointer hover:border-ink-muted',
      )}
    >
      <div className={clsx('h-0.5 w-full', railByType[fuse.type] ?? 'bg-rail-mcb')} aria-hidden />
      <div className="p-3 pb-4 flex flex-col gap-1.5">
        <div className="flex items-start justify-between">
          <span className="mono text-lg font-medium text-ink leading-none">{fuse.slotNumber ?? '—'}</span>
          {!readOnly && (
            <button type="button" aria-label="Fuse settings" onClick={onOpenSettings} className="btn-ghost btn-sm -m-1">
              <SettingsIcon size={14} />
            </button>
          )}
        </div>
        <span className="mono text-xs text-ink-muted">
          {fuse.type} {fuse.amperage ?? '?'}A{fuse.curveType ? `·${fuse.curveType}` : ''}{fuse.poles > 1 ? ` · ${fuse.poles}P` : ''}
        </span>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-medium text-ink line-clamp-2">{fuse.label ?? 'Unnamed'}</h3>
          {hasDevices && (
            <StatusChip
              percent={load.loadPercentage}
              status={load.status}
              totalKw={load.totalWattage / 1000}
            />
          )}
        </div>
        {dominantRoom && (
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: dominantRoom.color }} aria-hidden />
            <span className="text-xs text-ink-muted">{dominantRoom.name}</span>
          </div>
        )}
        {fuse.subPanel && (
          <Link
            to={`/panels/${fuse.subPanel.id}`}
            className="mono text-xs text-rail-rcbo hover:underline"
            onClick={e => e.stopPropagation()}
          >
            → {fuse.subPanel.name}
          </Link>
        )}
      </div>
      <LoadBar percent={load.loadPercentage} status={fuse.isActive ? load.status : 'inactive'} aria-label={`${fuse.label ?? 'fuse'} load`} />
    </article>
  );
}
```

Inactive fuses get `opacity-40` on the outer card and `status="inactive"` on the LoadBar (empty-rail look). The `readOnly` mode used by Rooms reverse-lens (Task 6.3) skips the settings button and makes the card clickable to jump.

- [ ] **Step 3: Create `useDominantRoom.ts`**

`client/src/hooks/useDominantRoom.ts`:
```ts
import { useMemo } from 'react';
import type { FuseWithSockets } from '@fusemapper/shared';
import { dominantRoomId } from '@fusemapper/shared';

export function useDominantRoom(fuse: FuseWithSockets) {
  return useMemo(
    () =>
      dominantRoomId({
        sockets: (fuse.sockets ?? []).map(s => ({
          roomId: s.roomId,
          devices: s.devices ?? [],
        })),
        junctionBoxes: (fuse.junctionBoxes ?? []).map(jb => ({
          roomId: jb.roomId,
          sockets: (jb.sockets ?? []).map(s => ({ roomId: s.roomId, devices: s.devices ?? [] })),
          devices: jb.devices ?? [],
        })),
        hardwiredDevices: fuse.hardwiredDevices ?? [],
      }),
    [fuse],
  );
}
```

- [ ] **Step 4: Manual verify**

On the Main panel in dev server, Row 2 fuse #2 (Stekeovn) should show a room dot for Kitchen (since its devices are kitchen-tagged).

- [ ] **Step 5: Commit**

```bash
git add client/src/components/panel/FuseNode.tsx client/src/hooks/useDominantRoom.ts client/src/hooks/index.ts
git commit -m "feat(panel): fuse card redesign with circuit hero and room dot

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.12: Sub-tree polishing

**Files:**
- Modify: `client/src/components/panel/SocketNode.tsx`, `JunctionBoxNode.tsx`, `SocketChain.tsx`, `HardwiredDeviceBranch.tsx`, `components/device/DeviceCard.tsx`

- [ ] **Step 1: Replace pastel backgrounds + soft shadows with `card-surface` + `border-hairline` everywhere in these files.**

- [ ] **Step 2: Replace room-colored fills (today applied as `style={{ backgroundColor: room.color }}`) with a left-edge 3px strip using `room.color` against a white card body. Room names and chips retain the color.**

- [ ] **Step 3: Replace connection-rail colors (currently pastel blue/purple) with `border-hairline` + rail-colored endpoint anchors.**

- [ ] **Step 4: Manual verify** on the Main panel.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/panel/SocketNode.tsx client/src/components/panel/JunctionBoxNode.tsx client/src/components/panel/SocketChain.tsx client/src/components/panel/HardwiredDeviceBranch.tsx client/src/components/device/DeviceCard.tsx
git commit -m "feat(panel): sub-tree polish with hairline rails and room-color left edges

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.13: Wire PanelEditor

**Files:**
- Modify: `client/src/pages/PanelEditor.tsx`
- Modify: `client/src/components/panel/PanelTree.tsx`

- [ ] **Step 1: In `PanelEditor.tsx`, replace the current `MainBreakerNode` rendering with `StickyStatusBar`**

Wire:
- `segments` from `panel.parentFuse` chain (climb to root via API or prop)
- `mainChipKind`: `'feed'` if `parentFuseId`, `'missing'` if no `mainBreakerAmperage` and no feed, else `'main'`
- `mainChipText`: format `MAIN 50A · 3P` / `FEED 40A · Main/Row 2/#5` / `MAIN — set`
- `totalKw` / `maxKw` / `loadPercent` / `loadStatus`: derive by summing `calculateLoad` across all fuses (existing util)
- `overloadedCount` / `warningCount`: counts of `status === 'danger'` / `'warning'`
- `onPrint`: existing print handler
- `onOpenPanelSettings`: existing settings modal trigger

- [ ] **Step 2: Remove central `MainBreakerNode` rendering from `PanelTree.tsx`**

- [ ] **Step 3: Wire `useExpandedRow` store in `PanelTree.tsx` so the collapse/expand state is centrally managed. Remove any now-redundant local state.**

- [ ] **Step 4: Manual verify on dev server**

- [ ] **Step 5: Commit**

```bash
git add client/src/pages/PanelEditor.tsx client/src/components/panel/PanelTree.tsx
git commit -m "feat(panel): wire sticky status bar and remove central main-breaker card

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 4.14: Docker cycle + manual verify (phase boundary)

- [ ] **Step 1: Build + start container**

```bash
docker compose build && docker compose up -d
```

- [ ] **Step 2: Check logs**

```bash
docker compose logs --tail=200
```

Expected: no errors.

- [ ] **Step 3: Browser check at `http://localhost:3050`**

Verify: sidebar restyled, all three pages render, panel view shows sticky status bar, rows collapse by default with DIN rail strip, expanding a row shows polished fuse cards with circuit-number hero + room dot on fuses dominated by one room, no central main-breaker card.

- [ ] **Step 4: Commit any trivial fixups**

If anything surfaced, fix and commit.

---

## Phase 5 — Interactions

### Task 5.1: `lastMutation` store + `UndoToast`

**Files:**
- Create: `client/src/stores/lastMutation.ts`
- Create: `client/src/components/ui/UndoToast.tsx`

- [ ] **Step 1: Implement store**

```ts
import { create } from 'zustand';

export interface PendingInverse {
  message: string;
  undo: () => void | Promise<void>;
  expiresAt: number;
  kind: 'success' | 'error';
  retry?: () => void | Promise<void>;
}

interface LastMutationState {
  pending: PendingInverse | null;
  record: (p: Omit<PendingInverse, 'expiresAt'>) => void;
  clear: () => void;
}

export const useLastMutation = create<LastMutationState>(set => ({
  pending: null,
  record: p => set({ pending: { ...p, expiresAt: Date.now() + 6000 } }),
  clear: () => set({ pending: null }),
}));
```

- [ ] **Step 2: Implement toast**

```tsx
import { useEffect } from 'react';
import { useLastMutation } from '@/stores/lastMutation';
import { X } from 'lucide-react';
import clsx from 'clsx';

export function UndoToast() {
  const pending = useLastMutation(s => s.pending);
  const clear = useLastMutation(s => s.clear);

  useEffect(() => {
    if (!pending) return;
    const ms = Math.max(0, pending.expiresAt - Date.now());
    const t = setTimeout(clear, ms);
    return () => clearTimeout(t);
  }, [pending, clear]);

  if (!pending) return null;

  return (
    <div
      role="status"
      className={clsx(
        'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 card-surface shadow-md',
        'px-4 py-3 min-w-[320px] flex items-center gap-4 transition-transform',
        pending.kind === 'error' && 'border-status-danger/40 bg-status-danger/5',
      )}
    >
      <span className="text-sm text-ink flex-1">{pending.message}</span>
      {pending.kind === 'success' ? (
        <button type="button" className="btn-secondary btn-sm" onClick={async () => { await pending.undo(); clear(); }}>
          Undo
        </button>
      ) : (
        pending.retry ? (
          <button type="button" className="btn-primary btn-sm" onClick={async () => { await pending.retry!(); clear(); }}>
            Retry
          </button>
        ) : null
      )}
      <button type="button" aria-label="Dismiss" className="btn-ghost btn-sm" onClick={clear}><X size={14} /></button>
    </div>
  );
}
```

- [ ] **Step 3: Mount toast in AppShell (once)**

In `AppShell.tsx` add `<UndoToast />` at the root.

- [ ] **Step 4: Commit**

```bash
git add client/src/stores/lastMutation.ts client/src/components/ui/UndoToast.tsx client/src/components/layout/AppShell.tsx
git commit -m "feat(ui): UndoToast + lastMutation store

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.2: Wire undo for move / delete / amperage mutations

**Files:**
- Modify: `client/src/hooks/useDevices.ts`, `useFuses.ts`

- [ ] **Step 1: In device move mutation, capture previous parent and call `useLastMutation.record` on success.**

Example transformation in `useDevices.ts` within the `moveDevice` mutation's `onSuccess`:
```ts
useLastMutation.getState().record({
  kind: 'success',
  message: `Moved ${moved.name}`,
  undo: () => moveDevice({
    id: moved.id,
    socketId: prev.socketId,
    fuseId: prev.fuseId,
    junctionBoxId: prev.junctionBoxId,
    isHardwired: prev.isHardwired,
    sortOrder: prev.sortOrder,
  }),
});
```

- [ ] **Step 2: Apply same pattern for `deleteDevice`, `deleteFuse`, `updateFuse` (amperage changes).**

- [ ] **Step 3: Manual verify**

Drop a device onto a different fuse in the dev UI, confirm toast appears with "Undo", click Undo — it returns.

- [ ] **Step 4: Commit**

```bash
git add client/src/hooks/useDevices.ts client/src/hooks/useFuses.ts
git commit -m "feat(ux): record inverse mutations for undo toast

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.3: DnD — pill drop target + auto-expand-on-hover

**Files:**
- Modify: `client/src/components/dnd/DndProvider.tsx`
- Modify: `client/src/components/ui/DinPill.tsx`
- Modify: `client/src/components/panel/RowCollapsed.tsx`

- [ ] **Step 1: In `DndProvider.tsx`, register a `useDroppable({ id: 'pill-' + fuseId })` per pill** (forward `id` from `DinRailStrip` → `DinPill`).

- [ ] **Step 2: Add `onDragOver` behavior on RowCollapsed: if the drag sits over the row body for ≥ 400 ms, call `useExpandedRow.expand(rowId)`.**

Use a simple ref-timer:
```tsx
const hoverTimer = useRef<number | null>(null);
const onDragEnter = () => {
  hoverTimer.current = window.setTimeout(() => expand(rowId), 400);
};
const onDragLeave = () => {
  if (hoverTimer.current) { clearTimeout(hoverTimer.current); hoverTimer.current = null; }
};
```

- [ ] **Step 3: On drop onto a pill, dispatch the same device-move mutation used by existing DnD.**

- [ ] **Step 4: Manual verify**

Collapse all rows, drag a device from the drawer:
- over a pill → pill highlights, drop completes, row stays collapsed, toast appears.
- over a row's empty area for 400 ms → row expands; drop in sub-tree still works.

- [ ] **Step 5: Commit**

```bash
git add client/src/components/dnd/DndProvider.tsx client/src/components/ui/DinPill.tsx client/src/components/panel/RowCollapsed.tsx
git commit -m "feat(dnd): pill drop target and row auto-expand on 400ms hover

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.4: `InsertFlow` composite

**Files:**
- Create: `client/src/components/ui/InsertFlow.tsx`

- [ ] **Step 1: Implement a stepped flow component**

Steps: (1) device search by preset name, (2) pick row (numbered list of current panel's rows), (3) pick fuse (fuses in chosen row), (4) confirm. Arrow-key nav. Emits `onComplete({ presetId, rowId, fuseId })`. Use `DEVICE_PRESETS` from shared and `createDevice` from `useDevices`.

```tsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { DEVICE_PRESETS } from '@fusemapper/shared';
import type { PanelWithRows } from '@fusemapper/shared';
import clsx from 'clsx';

export interface InsertFlowResult {
  presetId: string;
  rowId: string;
  fuseId: string;
}

export interface InsertFlowProps {
  currentPanel: PanelWithRows;
  onCancel: () => void;
  onComplete: (result: InsertFlowResult) => void;
}

type Step = 'device' | 'row' | 'fuse';

interface ListItem { id: string; label: string; sublabel?: string; }

function StepList({ items, onSelect, autoFocus = true }: {
  items: ListItem[];
  onSelect: (id: string) => void;
  autoFocus?: boolean;
}) {
  const [idx, setIdx] = useState(0);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus) container.current?.querySelector<HTMLButtonElement>('button')?.focus();
  }, [autoFocus]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(i => Math.min(i + 1, items.length - 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(i => Math.max(i - 1, 0)); }
      else if (e.key === 'Enter' && items[idx]) { e.preventDefault(); onSelect(items[idx].id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [idx, items, onSelect]);

  return (
    <div ref={container} className="max-h-80 overflow-auto" role="listbox">
      {items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={i === idx}
          onMouseEnter={() => setIdx(i)}
          onClick={() => onSelect(item.id)}
          className={clsx('w-full text-left px-4 py-2 flex items-baseline justify-between focus-ring',
            i === idx ? 'bg-paper' : 'bg-surface')}
        >
          <span className="text-sm text-ink">{item.label}</span>
          {item.sublabel && <span className="mono text-xs text-ink-muted">{item.sublabel}</span>}
        </button>
      ))}
      {items.length === 0 && <div className="px-4 py-6 text-sm text-ink-muted">No matches</div>}
    </div>
  );
}

export function InsertFlow({ currentPanel, onCancel, onComplete }: InsertFlowProps) {
  const [step, setStep] = useState<Step>('device');
  const [presetId, setPresetId] = useState<string | null>(null);
  const [rowId, setRowId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const deviceItems = useMemo<ListItem[]>(() =>
    DEVICE_PRESETS
      .filter(p => p.name.toLowerCase().includes(query.toLowerCase()))
      .map(p => ({ id: p.id, label: p.name, sublabel: p.estimatedWattage ? `${p.estimatedWattage}W` : undefined })),
    [query],
  );

  const rowItems = useMemo<ListItem[]>(() =>
    (currentPanel.rows ?? [])
      .sort((a, b) => a.position - b.position)
      .map(r => ({ id: r.id, label: r.label ?? `Row ${r.position}`, sublabel: `${r.fuses?.length ?? 0} fuses` })),
    [currentPanel.rows],
  );

  const fuseItems = useMemo<ListItem[]>(() => {
    const row = currentPanel.rows?.find(r => r.id === rowId);
    return (row?.fuses ?? [])
      .sort((a, b) => (a.slotNumber ?? 0) - (b.slotNumber ?? 0))
      .map(f => ({ id: f.id, label: f.label ?? 'Unnamed', sublabel: `#${f.slotNumber ?? '?'} · ${f.amperage ?? '?'}A` }));
  }, [currentPanel.rows, rowId]);

  return (
    <div className="flex flex-col gap-3">
      {step === 'device' && (
        <>
          <input
            autoFocus
            placeholder="Search device…"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="input"
          />
          <StepList items={deviceItems} onSelect={id => { setPresetId(id); setStep('row'); }} autoFocus={false} />
        </>
      )}
      {step === 'row' && (
        <StepList items={rowItems} onSelect={id => { setRowId(id); setStep('fuse'); }} />
      )}
      {step === 'fuse' && (
        <StepList items={fuseItems} onSelect={id => onComplete({ presetId: presetId!, rowId: rowId!, fuseId: id })} />
      )}
    </div>
  );
}
```

The caller (`CommandPalette` or `AddFab`) is responsible for translating `InsertFlowResult` into an actual `createDevice` mutation via `useDevices`.

- [ ] **Step 2: Commit**

```bash
git add client/src/components/ui/InsertFlow.tsx
git commit -m "feat(ui): InsertFlow shared device-insert step component

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.5: `CommandPalette` (desktop)

**Files:**
- Create: `client/src/hooks/useCommandPalette.ts`
- Create: `client/src/components/ui/CommandPalette.tsx`
- Modify: `client/src/components/layout/AppShell.tsx`

- [ ] **Step 1: Implement hook + binding**

```ts
import { create } from 'zustand';

interface CmdK { open: boolean; toggle: () => void; close: () => void; setOpen: (v: boolean) => void; }
export const useCommandPalette = create<CmdK>(set => ({
  open: false,
  toggle: () => set(s => ({ open: !s.open })),
  close: () => set({ open: false }),
  setOpen: v => set({ open: v }),
}));
```

Global key binding in `AppShell.tsx` (desktop only — check `useBreakpoint()`):
```ts
useEffect(() => {
  if (bp !== 'desktop') return;
  const onKey = (e: KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      useCommandPalette.getState().toggle();
    }
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}, [bp]);
```

- [ ] **Step 2: `CommandPalette.tsx` — full-screen-centered modal wrapping `InsertFlow` with a Jump-mode tab**

```tsx
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { InsertFlow } from './InsertFlow';
import { useCommandPalette } from '@/hooks/useCommandPalette';
import { usePanels, useRooms } from '@/hooks';
import { useDevices } from '@/hooks/useDevices';
import { useExpandedRow } from '@/stores/expandedRow';
import type { PanelWithRows } from '@fusemapper/shared';

type Mode = 'insert' | 'jump';

interface JumpHit {
  kind: 'panel' | 'fuse' | 'room';
  label: string;
  sublabel: string;
  navigate: () => void;
}

export function CommandPalette({ currentPanel }: { currentPanel: PanelWithRows | null }) {
  const { open, close } = useCommandPalette();
  const [mode, setMode] = useState<Mode>('insert');
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const panels = usePanels().data ?? [];
  const rooms = useRooms().data ?? [];
  const { createDevice } = useDevices();
  const expandRow = useExpandedRow(s => s.expand);

  useEffect(() => { if (!open) { setQuery(''); setMode('insert'); } }, [open]);

  const hits = useMemo<JumpHit[]>(() => {
    if (mode !== 'jump' || !query) return [];
    const q = query.toLowerCase();
    const out: JumpHit[] = [];
    for (const p of panels) {
      if (p.name.toLowerCase().includes(q)) {
        out.push({ kind: 'panel', label: p.name, sublabel: p.location ?? '',
          navigate: () => navigate(`/panels/${p.id}`) });
      }
      for (const row of p.rows ?? []) {
        for (const f of row.fuses ?? []) {
          const label = f.label ?? `Circuit #${f.slotNumber}`;
          if (label.toLowerCase().includes(q) || String(f.slotNumber).includes(q)) {
            out.push({ kind: 'fuse', label, sublabel: `${p.name} · Row ${row.position} · #${f.slotNumber}`,
              navigate: () => { navigate(`/panels/${p.id}`); expandRow(row.id); } });
          }
        }
      }
    }
    for (const r of rooms) {
      if (r.name.toLowerCase().includes(q)) {
        out.push({ kind: 'room', label: r.name, sublabel: 'Room', navigate: () => navigate('/rooms') });
      }
    }
    return out.slice(0, 20);
  }, [mode, query, panels, rooms, navigate, expandRow]);

  if (!open) return null;

  return (
    <div role="dialog" aria-label="Command palette" className="fixed inset-0 z-50 bg-black/30 flex items-start justify-center pt-24"
         onClick={close}>
      <div className="bg-surface w-full max-w-xl rounded-md card-surface overflow-hidden"
           onClick={e => e.stopPropagation()}>
        <div className="flex items-center border-b border-hairline">
          <button type="button" onClick={() => setMode('insert')}
                  className={`px-4 py-2 text-sm ${mode === 'insert' ? 'text-ink' : 'text-ink-muted'}`}>
            Insert
          </button>
          <button type="button" onClick={() => setMode('jump')}
                  className={`px-4 py-2 text-sm ${mode === 'jump' ? 'text-ink' : 'text-ink-muted'}`}>
            Jump
          </button>
          <button type="button" onClick={close} aria-label="Close" className="ml-auto btn-ghost btn-sm m-1">
            <X size={14} />
          </button>
        </div>
        <div className="p-4">
          {mode === 'insert' && currentPanel ? (
            <InsertFlow
              currentPanel={currentPanel}
              onCancel={close}
              onComplete={async ({ presetId, fuseId }) => {
                // Translate preset into createDevice payload (actual preset shape
                // lives in shared/DEVICE_PRESETS; caller translates presetId → preset).
                await createDevice({ fuseId, presetId });
                close();
              }}
            />
          ) : mode === 'insert' ? (
            <p className="text-sm text-ink-muted p-4">Open a panel to insert devices.</p>
          ) : (
            <>
              <input autoFocus placeholder="Search panels, rooms, circuits…"
                     value={query} onChange={e => setQuery(e.target.value)} className="input" />
              <div className="mt-2 max-h-80 overflow-auto">
                {hits.map((h, i) => (
                  <button key={i} type="button" onClick={() => { h.navigate(); close(); }}
                          className="w-full text-left px-3 py-2 hover:bg-paper focus-ring">
                    <span className="text-sm text-ink">{h.label}</span>
                    <span className="block mono text-xs text-ink-muted">{h.sublabel}</span>
                  </button>
                ))}
                {hits.length === 0 && query && <p className="p-3 text-sm text-ink-muted">No matches</p>}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
```

Note: `createDevice({ fuseId, presetId })` is the shape to use — update `useDevices.createDevice` if it doesn't already accept a `presetId` parameter (if not, map `DEVICE_PRESETS.find(p => p.id === presetId)` into the existing `CreateDeviceInput` shape within the hook). Mount `<CommandPalette currentPanel={currentPanel} />` in AppShell (desktop only); pass the current panel from the panel route via the existing React Query cache lookup.

- [ ] **Step 3: Manual verify**

On desktop: ⌘K opens palette; Insert flow lets you insert a device via keyboard; Jump navigates to a fuse.

- [ ] **Step 4: Commit**

```bash
git add client/src/hooks/useCommandPalette.ts client/src/components/ui/CommandPalette.tsx client/src/components/layout/AppShell.tsx
git commit -m "feat(ux): cmd-k palette with insert and jump modes

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.6: `AddFab` (tablet)

**Files:**
- Create: `client/src/components/ui/AddFab.tsx`
- Modify: `client/src/components/layout/AppShell.tsx`

- [ ] **Step 1: Implement FAB**

```tsx
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { InsertFlow } from './InsertFlow';
import type { PanelWithRows } from '@fusemapper/shared';

interface AddFabProps { currentPanel: PanelWithRows | null; }

export function AddFab({ currentPanel }: AddFabProps) {
  const [open, setOpen] = useState(false);
  if (!currentPanel) return null;
  return (
    <>
      <button
        type="button"
        aria-label="Add device"
        className="fixed bottom-6 right-6 z-40 btn-primary rounded-full w-14 h-14 shadow-md"
        onClick={() => setOpen(true)}
      >
        <Plus size={24} />
      </button>
      {open && (
        <div role="dialog" className="fixed inset-0 z-40 bg-black/30 flex items-end">
          <div className="bg-surface w-full rounded-t-lg p-4 max-h-[80vh] overflow-auto">
            <InsertFlow
              currentPanel={currentPanel}
              onCancel={() => setOpen(false)}
              onComplete={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
```

- [ ] **Step 2: Mount in AppShell only when `bp === 'tablet'` and we are inside a panel route**

- [ ] **Step 3: Commit**

```bash
git add client/src/components/ui/AddFab.tsx client/src/components/layout/AppShell.tsx
git commit -m "feat(ux): tablet AddFab reusing InsertFlow

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 5.7: Phase boundary docker cycle

```bash
docker compose build && docker compose up -d && docker compose logs --tail=200
```

Browser-verify: desktop ⌘K works, drag-drop to pill works, undo toast appears, tablet FAB opens bottom-sheet.

---

## Phase 6 — Other pages

### Task 6.1: Dashboard `PanelCard` + `HealthStrip`

**Files:**
- Create: `client/src/components/ui/HealthStrip.tsx`
- Create: `client/src/components/dashboard/PanelCard.tsx`
- Modify: `client/src/pages/Dashboard.tsx`

- [ ] **Step 1: Implement `HealthStrip.tsx`**

Takes an array of rows (each with `slotCapacity` + its fuses with load status). Renders a 16 px tall horizontal band; each fuse is a solid color-tinted cell (status color); empty slots are dashed.

```tsx
import clsx from 'clsx';
import { renderableSlots } from '@fusemapper/shared';
import type { LoadStatus } from './LoadBar';

export interface HealthStripRow {
  slotCapacity: number;
  fuses: { slotNumber: number | null; poles: number; loadStatus: LoadStatus }[];
}

interface HealthStripProps { rows: HealthStripRow[]; className?: string; }

const bgByStatus: Record<LoadStatus, string> = {
  safe: 'bg-status-safe',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  inactive: 'bg-status-inactive',
};

export function HealthStrip({ rows, className }: HealthStripProps) {
  return (
    <div className={clsx('flex flex-col gap-0.5', className)} aria-hidden>
      {rows.map((row, rIdx) => {
        const slots = renderableSlots(row.fuses, row.slotCapacity);
        return (
          <div key={rIdx} className="flex items-stretch h-3 gap-0.5">
            {slots.map((slot, i) => (
              <div
                key={i}
                style={{ flexGrow: slot.poles, flexBasis: 0 }}
                className={clsx(
                  'h-full rounded-sm',
                  slot.kind === 'empty'
                    ? 'border border-dashed border-slate-300'
                    : bgByStatus[slot.fuse.loadStatus],
                )}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 2: Implement `PanelCard.tsx`** with the layout described in spec §6.

- [ ] **Step 3: Replace Dashboard's current card grid** with `<PanelCard>` per panel, derived from `usePanels()` + load calc. 3-col desktop, 2-col tablet.

- [ ] **Step 4: Manual verify**

- [ ] **Step 5: Commit**

```bash
git add client/src/components/ui/HealthStrip.tsx client/src/components/dashboard/PanelCard.tsx client/src/pages/Dashboard.tsx
git commit -m "feat(dashboard): informative panel cards with health strip

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 6.2: 2-step New Panel dialog (with template picker)

**Files:**
- Create: `client/src/components/dashboard/NewPanelDialog.tsx`
- Modify: `client/src/pages/Dashboard.tsx`
- Modify: `client/src/api/panels.ts`
- Modify: `client/src/hooks/usePanels.ts`

- [ ] **Step 1: In API client add `createPanelFromTemplate({ templateId, name, location })` calling `POST /api/panels/from-template`.**

- [ ] **Step 2: Build dialog with 2 steps — template-card picker then name/location form.**

Use `ALL_TEMPLATES` from shared to render cards.

- [ ] **Step 3: Replace `+ New Panel` button to open this dialog.**

- [ ] **Step 4: Commit**

```bash
git add client/src/components/dashboard/NewPanelDialog.tsx client/src/pages/Dashboard.tsx client/src/api/panels.ts client/src/hooks/usePanels.ts
git commit -m "feat(dashboard): 2-step new panel dialog with template picker

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 6.3: Rooms reverse-lens

**Files:**
- Create: `client/src/components/rooms/RoomExpanded.tsx`
- Modify: `client/src/pages/RoomsPage.tsx`

- [ ] **Step 1: `RoomExpanded.tsx` renders, for a given roomId:**

```tsx
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculateLoad, type PanelWithRows, type Room } from '@fusemapper/shared';
import { useExpandedRow } from '@/stores/expandedRow';
import { FuseNode } from '@/components/panel/FuseNode';

interface RoomExpandedProps {
  room: Room;
  panels: PanelWithRows[];
  rooms: Room[];
}

interface Feeding {
  panelId: string;
  panelName: string;
  rowId: string;
  rowLabel: string;
  fuse: PanelWithRows['rows'][number]['fuses'][number];
  loadPercent: number;
  deviceNames: string[];
}

export function RoomExpanded({ room, panels, rooms }: RoomExpandedProps) {
  const navigate = useNavigate();
  const expandRow = useExpandedRow(s => s.expand);

  const feeding = useMemo<Feeding[]>(() => {
    const out: Feeding[] = [];
    for (const panel of panels) {
      for (const row of panel.rows ?? []) {
        for (const fuse of row.fuses ?? []) {
          const deviceNames: string[] = [];
          const collect = (device: { roomId: string | null; name: string }, inheritedRoomId?: string | null) => {
            const effective = device.roomId ?? inheritedRoomId ?? null;
            if (effective === room.id) deviceNames.push(device.name);
          };
          for (const s of fuse.sockets ?? []) {
            for (const d of s.devices ?? []) collect(d, s.roomId);
          }
          for (const jb of fuse.junctionBoxes ?? []) {
            for (const d of jb.devices ?? []) collect(d, jb.roomId);
            for (const s of jb.sockets ?? []) {
              for (const d of s.devices ?? []) collect(d, s.roomId ?? jb.roomId);
            }
          }
          for (const d of fuse.hardwiredDevices ?? []) collect(d);
          if (deviceNames.length > 0) {
            const load = calculateLoad({
              fuseId: fuse.id, amperage: fuse.amperage,
              sockets: fuse.sockets ?? [], junctionBoxes: fuse.junctionBoxes ?? [],
              hardwiredDevices: fuse.hardwiredDevices ?? [],
            });
            out.push({
              panelId: panel.id, panelName: panel.name,
              rowId: row.id, rowLabel: row.label ?? `Row ${row.position}`,
              fuse, loadPercent: load.loadPercentage, deviceNames,
            });
          }
        }
      }
    }
    return out.sort((a, b) => b.loadPercent - a.loadPercent);
  }, [panels, room.id]);

  return (
    <section className="p-4 space-y-6">
      <h3 className="text-base font-medium text-ink">Feeding circuits ({feeding.length})</h3>
      <div className="flex flex-wrap gap-4">
        {feeding.map(f => (
          <FuseNode
            key={f.fuse.id}
            fuse={f.fuse}
            rooms={rooms}
            onOpenSettings={() => {}}
            readOnly
            onJump={() => { navigate(`/panels/${f.panelId}`); expandRow(f.rowId); }}
          />
        ))}
      </div>
      <h3 className="text-base font-medium text-ink">Devices in {room.name}</h3>
      <ul className="divide-y divide-hairline">
        {feeding.flatMap(f => f.deviceNames.map(name => (
          <li key={`${f.fuse.id}-${name}`} className="py-2 flex items-baseline justify-between">
            <span className="text-sm text-ink">{name}</span>
            <span className="mono text-xs text-ink-muted">
              {f.panelName} · {f.rowLabel} · #{f.fuse.slotNumber}
            </span>
          </li>
        )))}
        {feeding.length === 0 && (
          <li className="py-4 text-sm text-ink-muted">No circuits currently feed this room.</li>
        )}
      </ul>
    </section>
  );
}
```

- [ ] **Step 2: RoomsPage** renders room cards; click-expand inline (use local useState for which room is expanded).

- [ ] **Step 3: Manual verify: click Kitchen → see circuits #2, #3 etc. with load bars.**

- [ ] **Step 4: Commit**

```bash
git add client/src/components/rooms/RoomExpanded.tsx client/src/pages/RoomsPage.tsx client/src/components/panel/FuseNode.tsx
git commit -m "feat(rooms): reverse-lens detail showing feeding circuits

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 6.4: `SwatchPicker` + Room editor

**Files:**
- Create: `client/src/components/ui/SwatchPicker.tsx`
- Create: `client/src/components/ui/SwatchPicker.test.tsx`
- Modify: wherever room edit UI exists (likely `RoomsPage.tsx` modal)

- [ ] **Step 1: Failing test**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SwatchPicker } from './SwatchPicker';

describe('SwatchPicker', () => {
  it('renders 12 swatches', () => {
    render(<SwatchPicker value="#C83E3E" onChange={() => {}} />);
    expect(screen.getAllByRole('radio')).toHaveLength(12);
  });

  it('marks current value as checked', () => {
    render(<SwatchPicker value="#C83E3E" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: /#C83E3E/ })).toBeChecked();
  });

  it('calls onChange when a swatch is clicked', async () => {
    const onChange = vi.fn();
    render(<SwatchPicker value="#C83E3E" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: /#D97706/ }));
    expect(onChange).toHaveBeenCalledWith('#D97706');
  });
});
```

- [ ] **Step 2: Implement**

```tsx
import { ROOM_SWATCHES } from '@fusemapper/shared';
import clsx from 'clsx';

interface SwatchPickerProps {
  value: string;
  onChange: (swatch: string) => void;
}

export function SwatchPicker({ value, onChange }: SwatchPickerProps) {
  return (
    <fieldset className="grid grid-cols-6 gap-2">
      <legend className="sr-only">Room color</legend>
      {ROOM_SWATCHES.map(swatch => (
        <label key={swatch} className="relative cursor-pointer focus-within:ring-2 focus-within:ring-rail-mcb rounded">
          <input
            type="radio"
            name="swatch"
            value={swatch}
            aria-label={swatch}
            checked={value.toUpperCase() === swatch}
            onChange={() => onChange(swatch)}
            className="sr-only"
          />
          <span
            style={{ backgroundColor: swatch }}
            className={clsx(
              'block w-8 h-8 rounded',
              value.toUpperCase() === swatch && 'ring-2 ring-offset-2 ring-ink',
            )}
          />
        </label>
      ))}
    </fieldset>
  );
}
```

- [ ] **Step 3: Replace the existing hex color input in the Room editor modal with `<SwatchPicker>`.**

- [ ] **Step 4: Commit**

```bash
git add client/src/components/ui/SwatchPicker.tsx client/src/components/ui/SwatchPicker.test.tsx client/src/pages/RoomsPage.tsx
git commit -m "feat(rooms): curated 12-swatch picker replaces hex input

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 6.5: Phase boundary docker cycle

```bash
docker compose build && docker compose up -d && docker compose logs --tail=200
```

Browser-verify: dashboard shows health strips, new-panel dialog has templates, rooms expand to show feeding circuits, room color edit uses swatch picker.

---

## Phase 7 — Empty states & templates

### Task 7.1: Server template route

**Files:**
- Create: `server/src/routes/templates.ts`
- Modify: `server/src/index.ts`

- [ ] **Step 1: Build the route**

Expose `POST /api/panels/from-template`. Body: `{ templateId: string; name: string; location?: string; parentFuseId?: string }`. Use `expandTemplate` from shared, create the Panel + Rows + Fuses in a Prisma transaction, return the full `PanelWithRows` shape.

```ts
import { Router } from 'express';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import { ALL_TEMPLATES, expandTemplate } from '@fusemapper/shared';

const prisma = new PrismaClient();
const router = Router();

const bodySchema = z.object({
  templateId: z.string(),
  name: z.string().min(1),
  location: z.string().optional(),
  parentFuseId: z.string().optional(),
});

router.post('/from-template', async (req, res) => {
  const parsed = bodySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
  const template = ALL_TEMPLATES.find(t => t.id === parsed.data.templateId);
  if (!template) return res.status(404).json({ message: 'Unknown template' });
  const exp = expandTemplate(template);

  const panel = await prisma.$transaction(async tx => {
    const p = await tx.panel.create({
      data: {
        name: parsed.data.name,
        location: parsed.data.location,
        mainBreakerAmperage: exp.mainBreakerAmperage,
        mainBreakerPoles: exp.mainBreakerPoles,
        parentFuseId: parsed.data.parentFuseId,
      },
    });
    const rowIds = new Map<number, string>();
    for (const r of exp.rows) {
      const row = await tx.row.create({ data: { panelId: p.id, position: r.position, maxFuses: r.maxFuses, label: r.label ?? undefined } });
      rowIds.set(r.position, row.id);
    }
    for (const f of exp.fuses) {
      await tx.fuse.create({
        data: {
          panelId: p.id,
          rowId: rowIds.get(f.rowPosition)!,
          slotNumber: f.slotNumber,
          poles: f.poles,
          amperage: f.amperage,
          type: f.type,
          curveType: f.curveType ?? null,
          label: f.label,
        },
      });
    }
    return tx.panel.findUniqueOrThrow({
      where: { id: p.id },
      include: { rows: { include: { fuses: true } }, fuses: true },
    });
  });

  res.json({ success: true, data: panel });
});

export default router;
```

- [ ] **Step 2: Mount in `server/src/index.ts`** via `app.use('/api/panels', templatesRouter)`.

- [ ] **Step 3: Commit**

```bash
git add server/src/routes/templates.ts server/src/index.ts
git commit -m "feat(server): POST /api/panels/from-template

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 7.2: Inline hint strip on empty panels

**Files:**
- Modify: `client/src/components/panel/PanelTree.tsx`

- [ ] **Step 1: When `rows.length === 0`, render a dashed dashed-outline placeholder row with text "Click to add your first row · or drag from the device palette". Clicking opens the existing "add row" dialog.**

- [ ] **Step 2: Commit**

```bash
git add client/src/components/panel/PanelTree.tsx
git commit -m "feat(panel): empty-state inline hint for first row

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 8 — Responsive

### Task 8.1: `ResponsiveGate` wrapper

**Files:**
- Create: `client/src/components/layout/ResponsiveGate.tsx`
- Modify: `client/src/main.tsx` or `client/src/App.tsx`

- [ ] **Step 1: Implement**

```tsx
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { PhoneList } from '@/pages/PhoneList';
import type { ReactNode } from 'react';

interface Props { children: ReactNode; }

export function ResponsiveGate({ children }: Props) {
  const bp = useBreakpoint();
  if (bp === 'phone') return <PhoneList />;
  return <>{children}</>;
}
```

- [ ] **Step 2: Wrap the `<AppShell>…</AppShell>` content in App.tsx with `<ResponsiveGate>`.**

- [ ] **Step 3: Commit** (with a placeholder PhoneList created in 8.3, so defer test until 8.3 lands).

### Task 8.2: Tablet collapsed-only lock

**Files:**
- Modify: `client/src/stores/expandedRow.ts`
- Modify: `client/src/components/panel/PanelTree.tsx`

- [ ] **Step 1: In PanelTree, read `useBreakpoint`. On tablet force `expandedRowId` to `null` and disable the expand interaction on `RowCollapsed` (but still allow pill clicks to navigate to a fuse detail sheet — for a first cut, clicking a pill opens the existing fuse modal).**

- [ ] **Step 2: Hide the DevicePalette drawer on tablet** (CSS: `hidden lg:block`).

- [ ] **Step 3: Commit**

```bash
git add client/src/components/panel/PanelTree.tsx client/src/components/device/DevicePalette.tsx
git commit -m "feat(responsive): tablet locks collapsed mode and hides drawer

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 8.3: `PhoneList` page

**Files:**
- Create: `client/src/pages/PhoneList.tsx`

- [ ] **Step 1: Implement**

Simple list-of-lists:
- Top: breadcrumb back button.
- `/` → `<PhoneList view="panels">` lists panels.
- Tapping a panel sets local view to rows; tapping a row sets view to fuses.
- Fuse item shows name + inline `<LoadBar percent…>` + ⚠ icon.
- Bottom note: "Open on a larger screen to edit."

Implementation may use route state or in-component drilldown state. Given phone scope is read-only, a single component managing local drill state is acceptable.

- [ ] **Step 2: Commit**

```bash
git add client/src/pages/PhoneList.tsx client/src/components/layout/ResponsiveGate.tsx client/src/App.tsx
git commit -m "feat(responsive): phone read-only drilldown list

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 8.4: Phase boundary docker cycle

```bash
docker compose build && docker compose up -d && docker compose logs --tail=200
```

Use DevTools device emulation: 600×800 tablet → collapsed lock + FAB; 390×800 phone → list view.

---

## Phase 9 — Data migration

### Task 9.1: `migrate-room-colors.ts` script

**Files:**
- Create: `server/src/scripts/migrate-room-colors.ts`

- [ ] **Step 1: Implement**

```ts
import { PrismaClient } from '@prisma/client';
import { migrateRoomColors } from '@fusemapper/shared';
import { writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const LOG_PATH = path.resolve(process.env.ROOM_COLOR_MIGRATION_PATH ?? '/data/room-color-migration.json');

async function main() {
  const prisma = new PrismaClient();
  if (existsSync(LOG_PATH)) {
    console.log(`[migrate-room-colors] already ran (${LOG_PATH}). Skipping.`);
    return;
  }
  const rooms = await prisma.room.findMany();
  const log = migrateRoomColors(rooms);
  await prisma.$transaction(
    log.updates.map(u =>
      prisma.room.update({ where: { id: u.id }, data: { color: u.after } }),
    ),
  );
  await writeFile(LOG_PATH, JSON.stringify(log, null, 2), 'utf8');
  console.log(`[migrate-room-colors] updated ${log.updates.length} rooms; log at ${LOG_PATH}`);
  await prisma.$disconnect();
}

main().catch(err => { console.error(err); process.exit(1); });
```

- [ ] **Step 2: Add npm script to server**

In `server/package.json`:
```json
"migrate:room-colors": "tsx src/scripts/migrate-room-colors.ts"
```

- [ ] **Step 3: Commit**

```bash
git add server/src/scripts/migrate-room-colors.ts server/package.json
git commit -m "feat(server): one-shot room-color migration script

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 9.2: Settings `MigrationCard`

**Files:**
- Create: `client/src/components/settings/MigrationCard.tsx`
- Create: `server/src/routes/migrations.ts`
- Modify: `server/src/index.ts`
- Modify: `client/src/pages/SettingsPage.tsx`

- [ ] **Step 1: Server endpoint**

Create `server/src/routes/migrations.ts`:
```ts
import { Router } from 'express';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { PrismaClient } from '@prisma/client';
import type { RoomColorMigrationLog } from '@fusemapper/shared';

const LOG_PATH = path.resolve(process.env.ROOM_COLOR_MIGRATION_PATH ?? '/data/room-color-migration.json');
const prisma = new PrismaClient();
const router = Router();

router.get('/room-colors', async (_req, res) => {
  if (!existsSync(LOG_PATH)) return res.status(404).json({ message: 'No migration on record' });
  const raw = await readFile(LOG_PATH, 'utf8');
  res.json({ success: true, data: JSON.parse(raw) });
});

const overrideSchema = z.object({ after: z.string().regex(/^#[0-9A-Fa-f]{6}$/) });

router.put('/room-colors/:id', async (req, res) => {
  if (!existsSync(LOG_PATH)) return res.status(404).json({ message: 'No migration on record' });
  const parsed = overrideSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
  const log = JSON.parse(await readFile(LOG_PATH, 'utf8')) as RoomColorMigrationLog;
  const entry = log.updates.find(u => u.id === req.params.id);
  if (!entry) return res.status(404).json({ message: 'Unknown room in migration' });
  entry.after = parsed.data.after.toUpperCase() as typeof entry.after;
  await prisma.room.update({ where: { id: entry.id }, data: { color: entry.after } });
  await writeFile(LOG_PATH, JSON.stringify(log, null, 2), 'utf8');
  res.json({ success: true, data: entry });
});

router.post('/room-colors/dismiss', async (_req, res) => {
  if (!existsSync(LOG_PATH)) return res.status(404).json({ message: 'No migration on record' });
  const log = JSON.parse(await readFile(LOG_PATH, 'utf8')) as RoomColorMigrationLog & { dismissedAt?: string };
  log.dismissedAt = new Date().toISOString();
  await writeFile(LOG_PATH, JSON.stringify(log, null, 2), 'utf8');
  res.json({ success: true });
});

export default router;
```

Also add `dismissedAt?: string` to `RoomColorMigrationLog` in `packages/shared/src/utils/swatch-migration.ts` and re-export.

Mount in `server/src/index.ts`:
```ts
import migrationsRouter from './routes/migrations.js';
app.use('/api/migrations', migrationsRouter);
```

- [ ] **Step 2: Card component**

Create `client/src/components/settings/MigrationCard.tsx`:
```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SwatchPicker } from '../ui/SwatchPicker';
import { apiClient } from '@/api/client';
import type { RoomColorMigrationLog } from '@fusemapper/shared';

const KEY = ['migrations', 'room-colors'];

async function fetchLog(): Promise<RoomColorMigrationLog & { dismissedAt?: string } | null> {
  const res = await fetch('/api/migrations/room-colors');
  if (res.status === 404) return null;
  const json = await res.json();
  return json.data;
}

export function MigrationCard() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: KEY, queryFn: fetchLog });

  const override = useMutation({
    mutationFn: async ({ id, after }: { id: string; after: string }) => {
      await apiClient.put(`/migrations/room-colors/${id}`, { after });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  const dismiss = useMutation({
    mutationFn: async () => apiClient.post('/migrations/room-colors/dismiss', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });

  if (isLoading || !data || data.dismissedAt) return null;

  return (
    <section className="card-surface p-4 space-y-3">
      <header className="flex items-baseline justify-between">
        <div>
          <h2 className="text-base font-medium text-ink">Room colors migrated</h2>
          <p className="text-xs text-ink-muted">Your room colors were mapped to the new curated palette. Override if any choice doesn't fit.</p>
        </div>
        <button type="button" className="btn-secondary btn-sm" onClick={() => dismiss.mutate()}>Dismiss</button>
      </header>
      <ul className="divide-y divide-hairline">
        {data.updates.map(u => (
          <li key={u.id} className="py-2 flex items-center gap-4">
            <span className="text-sm text-ink flex-1">{u.name}</span>
            <span className="mono text-xs text-ink-muted">{u.before} → {u.after}</span>
            <SwatchPicker value={u.after} onChange={after => override.mutate({ id: u.id, after })} />
          </li>
        ))}
      </ul>
    </section>
  );
}
```

Note: `apiClient.post` / `apiClient.put` must be compatible with the existing `client/src/api/client.ts` wrapper; if it only exposes `.get`, extend it with `post` and `put` methods using plain `fetch`.

- [ ] **Step 3: Mount `MigrationCard` at the top of SettingsPage; hide when the GET returns 404 or the log has `dismissedAt`.**

- [ ] **Step 4: Commit**

```bash
git add client/src/components/settings/MigrationCard.tsx server/src/routes/migrations.ts server/src/index.ts client/src/pages/SettingsPage.tsx
git commit -m "feat(settings): one-shot migration status card with override

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 9.3: Run migration in Docker entrypoint

**Files:**
- Modify: `docker-entrypoint.sh`

- [ ] **Step 1: After `prisma db push`, append:**

```sh
node /app/server/dist/scripts/migrate-room-colors.js || echo "room-color migration already ran"
```

Ensure the build emits this script (add to `server/tsconfig.json` include if needed).

- [ ] **Step 2: Commit**

```bash
git add docker-entrypoint.sh server/tsconfig.json
git commit -m "chore(docker): run room-color migration during entrypoint

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 10 — Print + A11y final pass

### Task 10.1: Print typography

**Files:**
- Modify: `client/src/components/panel/PrintableCircuitList.tsx`
- Modify: `client/src/index.css`

- [ ] **Step 1: Swap all font-family uses to Plex; ensure `:root { --paper: #ffffff }` override lands in `@media print`.**

- [ ] **Step 2: Tables use `mono` for: cable cross section, amperage, circuit length, circuit number. Headings stay in Plex Sans 500.**

- [ ] **Step 3: Manual verify via `window.print()` preview.**

- [ ] **Step 4: Commit**

```bash
git add client/src/components/panel/PrintableCircuitList.tsx client/src/index.css
git commit -m "feat(print): NEK doc typography pass

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

### Task 10.2: A11y audit

**Files:**
- Modify: wherever audit surfaces issues (no pre-known list; inspect tab-order, focus rings, aria-labels)

- [ ] **Step 1: Keyboard traversal of panel view**

Tab through: status bar controls → row chevron → pills → fuse card (when expanded) → sub-tree nodes. Ensure each receives visible focus ring. Arrow-right / Arrow-left / Enter on focused row header toggles expand.

- [ ] **Step 2: Verify ⚠ / ◐ glyph redundancy appears wherever status colors appear.**

Files to scan: `StatusChip`, `DinPill`, `UndoToast` (danger kind), `StickyStatusBar` (warningCount), `PanelCard` mini-strip, `RowExpanded` row-overload chip.

- [ ] **Step 3: Verify every icon-only button has `aria-label`.**

Grep: `lucide-react` imports → neighboring `<button>` or `<IconButton>` calls should have `aria-label`. Known suspects: panel/fuse settings gears, undo toast X, FAB, palette close.

- [ ] **Step 4: Manual verify in docker cycle**

- [ ] **Step 5: Commit**

```bash
git add -p   # review before staging
git commit -m "fix(a11y): focus rings, keyboard expand, aria-label audit

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 11 — Ship

### Task 11.1: Final docker rebuild + smoke test

```bash
docker compose down
docker compose build --no-cache
docker compose up -d
docker compose logs --tail=500
```

Visit `http://localhost:3050` and smoke-test:

- [ ] Dashboard: cards render with health strips; `+ New Panel` opens 2-step dialog; picking "Norwegian household" creates a seeded panel.
- [ ] Sidebar: slate chrome, active accent bar moves across pages.
- [ ] Panel view: sticky status bar with breadcrumb, rows collapsed by default, DIN-rail pill strip with correct pole-spans, click pill expands row and focuses fuse card, circuit number is the card hero, room dot appears on dominated fuses, load bar animates.
- [ ] Sub-panel: breadcrumb segment + `FEED` chip appear.
- [ ] Drag-drop: drawer → pill drop works; drawer → row body auto-expands after ~0.4 s and drops into sub-tree; undo toast appears and reverts.
- [ ] ⌘K palette opens; Insert flow completes; Jump navigates.
- [ ] Rooms: reverse-lens expands, clicking a feeding circuit jumps to panel; swatch picker is used for color edit.
- [ ] Settings: migration card present + override works once (then dismissible).
- [ ] Print: `window.print()` on a panel renders NEK doc with Plex typography + light background.
- [ ] Resize to 900 × 800: sidebar collapses to icons, rows lock collapsed, FAB visible.
- [ ] Resize to 400 × 700: PhoneList renders read-only.

### Task 11.2: Push + merge

- [ ] **Step 1: Rebase / sync with `main` and resolve any conflicts.**

- [ ] **Step 2: Push branch**

```bash
git push -u origin redesign/industrial
```

- [ ] **Step 3: Open a PR if a remote review is wanted; otherwise fast-forward merge locally**

```bash
git checkout main && git merge --ff-only redesign/industrial && git push
```

---

## Test strategy summary

- **Unit (Vitest):** `slot-capacity`, `dominant-room`, `swatch-migration`, `seed-template`, `useBreakpoint`, `LoadBar`, `StatusChip`, `DinPill`, `SwatchPicker`.
- **Manual (docker cycle):** every visual/interaction element per spec §10 and Task 11.1 checklist.
- **Not in scope:** full E2E Playwright suite (rejected per Q17/Q23 scope discipline — can be added later).

## Open migration note (non-blocking)

The room-color migration runs at container boot and leaves a JSON sidecar at `/data/room-color-migration.json`. If the sidecar is deleted, the next boot will attempt a re-run, which is idempotent on already-curated hex values but will overwrite any post-migration user edits. The Settings MigrationCard dismiss step writes `dismissedAt` into the sidecar to make this plain to the user.
