# Code Review — FuseMapper — 2026-07-02 — reviewed by Fable 5

## Summary

FuseMapper is a well-organized, self-hosted panel-mapping app: clean monorepo layout, consistent Zod validation on every route, typecheck passes in all three workspaces, and all 71 existing tests pass. There is no authentication anywhere; that appears intentional for a LAN-only self-hosted tool and is not treated as a finding, but it means the API must not be exposed to the internet. The two most serious problems compound each other: the JSON export (the app's only backup mechanism) is completely broken and downloads the literal string `undefined`, while the Docker entrypoint runs `prisma db push --accept-data-loss` against the production database on every container start — so a schema change can silently destroy data with no working backup to fall back on. Below that, there is a cluster of user-facing bugs (fuse NEK fields silently dropped on create, a modal that re-opens itself when you try to close it, reorder operations that 500 on unique constraints) and a set of latent integrity/reliability risks typical of a fast-moving solo project.

## Findings

### [SEV-1] Production entrypoint runs `prisma db push --accept-data-loss` on every boot, with no migrations and no backup
> **FIXED:** entrypoint now timestamp-backs-up the SQLite DB (keeping 10 newest) before schema sync and drops `--accept-data-loss` so destructive changes abort instead of dropping data.
- **File:** docker-entrypoint.sh:5 (also Dockerfile:76, server/prisma/ — no `migrations/` directory exists)
- **Issue:** Every `docker compose up` re-syncs the live SQLite volume to the current schema with data loss pre-approved. `db push --accept-data-loss` will drop columns/tables (e.g. any renamed field is drop-and-recreate) without prompting. The documented workflow in CLAUDE.md (`build` → `up` on every change) makes this run constantly against the only copy of the user's data. Combined with the broken export (next finding), a destructive schema change is unrecoverable.
- **Evidence:** `npx prisma db push --skip-generate --accept-data-loss` is unconditional in the entrypoint; the project has no `prisma/migrations/` directory, so there is no migration history to apply instead.
- **Suggested fix:** Adopt `prisma migrate dev`/`migrate deploy` (checked-in migrations, applied with `prisma migrate deploy` in the entrypoint). At minimum: remove `--accept-data-loss`, and copy the SQLite file to a timestamped backup inside the data volume before any schema sync.
- **Verification:** Rename a column in schema.prisma, rebuild, start the container with a populated volume: startup should either apply a safe migration or refuse, and a backup file should exist in `/app/server/data/`. Data must survive.

### [SEV-2] JSON export downloads the literal string `undefined` — backup feature completely broken
> **FIXED:** export now returns `{ data, success }` like every other route so the client unwrap yields the real object; SettingsPage surfaces export failures inline instead of only console.error. Verified by live round-trip (export produced 4.3 KB of real JSON).
- **File:** server/src/routes/export.ts:52; client/src/api/export.ts:5; client/src/api/client.ts:19-21; client/src/pages/SettingsPage.tsx:14-34
- **Issue:** The server returns the export object bare (`res.json(exportData)`), but the shared API client unwraps every response with `return data.data`. `ExportData` has no `data` property, so `exportApi.export()` resolves to `undefined`. `JSON.stringify(undefined)` is `undefined`, and `new Blob([undefined])` coerces it to the string `"undefined"` — the downloaded "backup" is a 9-byte junk file. No error is surfaced (the catch only does `console.error`), so the user believes they have backups.
- **Evidence:** Every other route wraps responses as `{ data, success }`; export is the only one that doesn't, and the only client caller that assumes the wrapper anyway.
- **Suggested fix:** Wrap the export response as `{ data: exportData, success: true }` like every other endpoint (or add a raw-fetch path in the client for this endpoint). Also surface export failures to the user instead of `console.error`.
- **Verification:** Click Export JSON in Settings; open the downloaded file and confirm it contains `{"version":"2.0.0",...}`. Add a client test asserting `exportApi.export()` returns an object with `panels`.

### [SEV-2] Export/import round-trip silently loses most of the data model
> **FIXED:** export mirrors the full tree (rows, all fuse fields incl. slotNumber/SPD/NEK, junction boxes + their sockets/devices, hardwired devices, sub-panel `parentFuseId`/`feedAmperage`, room `code`); version bumped to 3.0.0; import schema/writer recreate all of it with a second pass to relink sub-panels and remapped room/row/fuse ids; unassigned filter now `socketId+fuseId+junctionBoxId all null`. Verified: live seed→export→wipe→import round-trip yields identical normalized snapshots and restores the sub-panel link.
- **File:** server/src/routes/export.ts:9-56 (export query), 59-116 (import schema), 119-261 (import writer)
- **Issue:** Even once the unwrap bug is fixed, the export omits: rows (and fuse→row assignment), junction boxes and their sockets/devices, hardwired devices on fuses, `slotNumber`, SPD fields, NEK cable fields, sub-panel relationships (`parentFuseId`/`feedAmperage`), all extended main-breaker fields, and room `code`. The `unassignedDevices` query (`where: { socketId: null }`, line 37) also sweeps up devices attached to fuses/junction boxes and re-imports them as unassigned. Restoring from this file reconstructs a skeleton, not the panel.
- **Evidence:** The export include tree only covers `panels → fuses → sockets → devices`; the import writer creates only those four levels plus rooms (without `code`).
- **Suggested fix:** Mirror the full `panelIncludes` tree used by `GET /api/panels` in the export, bump the format version, and extend the import schema/writer to recreate rows, junction boxes, hardwired devices, sub-panel links, and all fuse fields. Fix the unassigned filter to `socketId: null AND fuseId: null AND junctionBoxId: null` (same logic as devices route).
- **Verification:** Round-trip test: seed a panel from the Norwegian template, add a junction box, hardwired device and sub-panel; export, wipe DB, import; diff the two `GET /api/panels` payloads (ignoring ids/timestamps).

### [SEV-2] Creating a fuse silently drops the NEK 400 cable fields (schema drift between duplicated route schemas)
> **FIXED:** added `cableCrossSection`/`circuitLength` to the `createFuseSchema` in panels.ts (the only drift from the fuses.ts copy) so `POST /api/panels/:id/fuses` persists them. Verified live: creating a fuse with `cableCrossSection:"3x2.5mm²"` returns it. (Kept the minimal field add rather than the larger shared-module dedup refactor.)
- **File:** server/src/routes/panels.ts:256-276 (createFuseSchema); server/src/routes/fuses.ts:13-36 (the newer copy)
- **Issue:** `createFuseSchema` exists twice. The copy in fuses.ts includes `cableCrossSection` and `circuitLength`; the copy in panels.ts — used by `POST /api/panels/:panelId/fuses`, which is what FuseModal's "Add Breaker" and the delete-undo recreate path call — does not. Zod strips unknown keys, so a user who fills in the cable specs when creating a breaker loses them silently. Editing afterwards works, which makes the loss look random.
- **Evidence:** client/src/components/panel/FuseModal.tsx sends `cableCrossSection`/`circuitLength` on both create and edit; only the edit (PATCH `/api/fuses/:id`) schema accepts them.
- **Suggested fix:** Delete the duplicate in panels.ts and import the single schema (and `fuseIncludes`) from a shared module used by both routes.
- **Verification:** POST `/api/panels/:id/fuses` with `cableCrossSection: "3x2.5mm²"` and assert the created fuse returns it; also create a breaker with cable specs in the UI and confirm they appear in the printable circuit list.

### [SEV-2] Compact device cards render their edit modal inside the click-to-open container — modal instantly re-opens on Cancel/X/backdrop
> **FIXED:** moved `DeviceModal` out of the clickable div (fragment sibling, matching the non-compact branch) and portal-ized `Modal` via `createPortal`. Note: the portal alone is insufficient — React re-propagates synthetic events from a portal through the *React* tree, so the structural move is the actual fix (added a DeviceCard regression test that fails on the old structure and passes on the new one). File was 110 lines, not 362-392 as reported.
- **File:** client/src/components/device/DeviceCard.tsx (compact branch); client/src/components/ui/Modal.tsx (renders inline, no portal)
- **Issue:** In the compact branch, `<DeviceModal>` is a DOM child of the div whose `onClick` does `setShowModal(true)`. `Modal` does not use `createPortal`, so clicks on the modal's Cancel button, X button, or backdrop bubble up to that div and immediately set the state back to open. The modal can effectively only be dismissed with Escape (or by Save, whose close happens after the async mutation). This affects every device listed inside a socket (`DeviceList compact` in SocketNode).
- **Evidence:** The non-compact branch and `HardwiredDeviceCard` render the modal as a fragment sibling outside the click handler and don't have the problem.
- **Suggested fix:** Render `DeviceModal` outside the clickable div in the compact branch (match the non-compact structure), or make `Modal` render through `ReactDOM.createPortal(document.body)` — the portal fix also hardens every other nested-modal usage.
- **Verification:** Open a device from a socket's compact list and click Cancel, the X, and the backdrop — each must close the modal without Escape.

### [SEV-2] Row/fuse reordering can violate unique constraints and surface as bare 500s; Prisma errors are never mapped
> **FIXED:** added a `Prisma.PrismaClientKnownRequestError` branch to the error handler — P2002 → 409 (human message incl. the conflicting fields), P2025 → 404, P2003 → 400. Verified live: reorder onto an occupied position now returns 409 "That value is already taken (panel_id, position)", delete of a missing id returns 404, device against a nonexistent socket returns 400. (Kept the minimal error-mapping fix, which satisfies the finding's verification; did not add swap/shift reorder logic as that is a larger enhancement beyond the reported defect.)
- **File:** server/src/routes/rows.ts:72-86 (`PATCH /rows/:id/reorder`); server/src/routes/fuses.ts:103-121 (slotNumber via PATCH); server/prisma/schema.prisma:52 (`@@unique([panelId, position])`), 90 (`@@unique([panelId, slotNumber])`); server/src/middleware/error-handler.ts:15-43
- **Issue:** Reordering writes the target `position`/`slotNumber` directly with no swap/shift logic and no transaction. Moving a row to an occupied position, or giving a fuse an occupied slot number, throws Prisma `P2002` — and the error handler only understands `ApiError` and `ZodError`, so the client gets a generic 500 "Internal server error". The same gap turns `P2025` (update/delete of a missing id) into 500 instead of 404, and FK violations (`P2003`, e.g. creating a device against a nonexistent socket) into 500 instead of 400.
- **Evidence:** `prisma.row.update({ data: { position } })` with `@@unique([panelId, position])`; error-handler has no `Prisma.PrismaClientKnownRequestError` branch.
- **Suggested fix:** Add a Prisma known-error branch to the error handler (P2002 → 409 with a human message, P2025 → 404, P2003 → 400). For reorder, perform a transaction that shifts/swaps conflicting siblings, or validate the target position first and return 400.
- **Verification:** Create two rows, PATCH row B's position to row A's value — expect a 4xx with a clear message, not 500. DELETE `/api/panels/nonexistent` — expect 404.

### [SEV-3] "Undo" after deleting a fuse recreates the fuse but not its cascade-deleted children
> **FIXED (honest-copy option):** when the deleted fuse had sockets/junction boxes/hardwired devices, the toast now says "undo restores the breaker only (attached devices are not restored)" instead of implying a full restore. Also fixed `findFuseInPanel` to search `panel.fuses` (unassigned fuses), so fuses not in a row now get an undo offer too. (Chose the honest-copy fix the finding offers over full subtree snapshot/recreate, which would be a much larger change.)
- **File:** client/src/hooks/useFuses.ts:100-135 (undo recreate); server/prisma/schema.prisma:104,123,148 (sockets/junction boxes/devices cascade on fuse delete)
- **Issue:** Deleting a fuse cascades to its sockets, junction boxes and hardwired devices. The undo toast then recreates only the fuse record, silently losing all attached loads while telling the user the deletion was undone. Also, `findFuseInPanel` (line 15) only searches `panel.rows`, so fuses not assigned to a row never get an undo offer at all.
- **Evidence:** The undo callback calls `fusesApi.create()` with fuse scalars only; nothing recreates children.
- **Suggested fix:** Either snapshot the full subtree in `onMutate` and recreate it on undo, or change the toast copy to say what will actually be restored ("Restore breaker (devices are not restored)").
- **Verification:** Delete a fuse with two sockets and a device, press Undo, confirm the restored fuse shows its sockets/devices (or the honest copy).

### [SEV-3] `PATCH /api/devices/:id/move` can leave a device with two parents; the "one parent" guard contains a dead clause
> **FIXED:** move now writes all three parent FKs explicitly (`socketId ?? null`, etc.) so untargeted parents are nulled — a device can no longer keep an old parent. Removed the dead `!(socketId && isHardwired && parentCount === 1)` clause (unreachable inside the `parentCount > 1` branch). Verified: moving a socket-attached device with `{fuseId}` only leaves `socketId` null.
- **File:** server/src/routes/devices.ts:146-198 (move), 93-98 (create guard), 152-156 (move guard)
- **Issue:** The move endpoint only updates fields present in the request, so `{ fuseId: "x" }` without explicit `socketId: null` leaves the old `socketId` set — the device is then counted twice in load calculations. The guard checks only the request payload, not the resulting row state. The current DnD client always sends explicit nulls, so this is latent, but any other caller (curl, future code) can corrupt state. Separately, the exception clause `!(socketId && isHardwired && parentCount === 1)` is inside a `parentCount > 1` branch, so it can never be true — dead logic that obscures intent.
- **Evidence:** `data: { socketId: socketId !== undefined ? socketId : undefined, ... }` — undefined means "keep".
- **Suggested fix:** In move, treat it as a reassignment: read the device, then write all three parent FKs explicitly (nulling the ones not targeted). Delete the dead exception clauses.
- **Verification:** Move a socket-attached device with body `{"fuseId": "<id>"}` only; fetch it and assert `socketId` is null.

### [SEV-3] Fuse can be attached to a row belonging to a different panel
> **FIXED:** `validateRowCapacity` now takes an expected panelId and throws 400 "Row belongs to a different panel" on mismatch; the panel fuse-create passes `data.panelId` and the fuse PATCH fetches the fuse's panelId first. Verified: both creating and PATCHing a fuse with a row from another panel return 400.
- **File:** server/src/routes/fuses.ts:103-121 (PATCH accepts any rowId); server/src/routes/panels.ts:310-339 (create likewise); validateRowCapacity (fuses.ts:41-64) never checks `row.panelId`
- **Issue:** Neither create nor update verifies that the target row belongs to the fuse's panel. A stale client cache or scripted call can produce a fuse whose `panelId` is A but whose `rowId` is in panel B; it then renders inside panel B's row while counting toward panel A's totals, and `@@unique([panelId, slotNumber])` no longer protects the visual slot layout.
- **Evidence:** `validateRowCapacity` loads the row only to count fuses.
- **Suggested fix:** In `validateRowCapacity` (or beside it), fetch the fuse/panel and reject with 400 when `row.panelId !== fuse.panelId`.
- **Verification:** Create two panels, PATCH a fuse in panel A with a rowId from panel B — expect 400.

### [SEV-3] Check-then-act sequences are non-transactional (row capacity, sub-panel uniqueness, sortOrder/label auto-increment)
> **PARTIALLY FIXED (latent, single-user SQLite):** wrapped the highest-value path — the panel fuse-create — so capacity/panel validation, sortOrder derivation and the insert run in one `prisma.$transaction` (removed the now-inlined `validateRowCapacity` helper). Verified capacity/cross-panel rejects and sortOrder derivation still work. The other two named cases are already integrity-protected by DB unique constraints that now surface as clean 409s after the error-handler fix: sub-panel double-create (`@unique parentFuseId`) and slot/position collisions (`@@unique`). Deferred as low-value for a single-writer SQLite deployment: transactional wrapping of every socket/JB sortOrder path and switching room-count labels to max-suffix+1 (a label-semantics change). See "Deferred" in the Fix Session Summary.
- **File:** server/src/routes/fuses.ts:41-64 (capacity), 313-343 (sub-panel exists check), 176-203 (sortOrder + label count); same patterns in panels.ts, junction-boxes.ts, sockets.ts
- **Issue:** Capacity validation, "fuse already has a sub-panel", max-sortOrder computation, and room-count-based auto-labels each read then write without a transaction. Concurrent requests can exceed `maxFuses`, generate duplicate sortOrders or duplicate labels (e.g. two `KIT-S3`), and the label counter also renumbers wrongly after deletions. Single-user SQLite makes this low-probability, so it's latent rather than active — the sub-panel double-create case is actually caught by the `@unique` on `parentFuseId`, but surfaces as a 500 via the unmapped P2002 (see the error-mapping finding).
- **Suggested fix:** Wrap read-validate-write route bodies in `prisma.$transaction`; the templates route (templates.ts:28) already shows the pattern. For labels, prefer max-existing-suffix + 1 over row counts.
- **Verification:** Fire 5 parallel fuse-creates at a row with one free slot; at most one should succeed.

### [SEV-3] Cleared text fields can never be persisted (edit modals send `undefined` instead of `null`)
> **FIXED:** edit modals now send `null` (not `undefined`) for emptied clearable strings — FuseModal (label/manufacturer/model/notes/deviceUrl/cableCrossSection), SocketModal & JunctionBoxModal (label/notes), PanelEditor (location); the corresponding server schemas and shared Update/Create input types accept `.nullable()` for those fields. Verified live: setting then clearing a fuse note/manufacturer/cable, a socket label, and a panel location all persist as null.
- **File:** client/src/components/panel/FuseModal.tsx:110-131 (handleSubmit `x || undefined`); SocketModal.tsx:52-58; JunctionBoxModal.tsx:52-58; PanelEditor.tsx:100 (`location: formData.location || undefined`)
- **Issue:** Emptying label, notes, manufacturer, model, deviceUrl, cable cross-section, or panel location and pressing Save silently keeps the old value: `'' || undefined` drops the key from the JSON body, and the PATCH schemas treat missing keys as "no change". The server schemas mostly don't accept `null` for these fields either, so this needs both sides touched. (Room clearing works because those modals send `roomId: null`, which the schemas accept.)
- **Suggested fix:** Make the update schemas accept `.nullable()` for clearable string fields and have the modals send `null` for emptied inputs (the `mainBreaker*` fields in PanelEditor already do this correctly).
- **Verification:** Give a fuse a note, save, reopen, clear the note, save, reopen — the note must be gone.

### [SEV-3] Command palette hijacks Tab and has no focus trap — keyboard users cannot navigate inside it
> **FIXED:** removed the Tab-swallowing mode toggle so Tab moves focus normally; added a focus trap (Tab/Shift+Tab wrap within the dialog) and focus save/restore around open/close. Mode switching stays on the Insert/Jump buttons (hint updated). The shared Modal focus trap remains the lower-priority item the finding flagged and was not changed.
- **File:** client/src/components/ui/CommandPalette.tsx:54 (`if (e.key === 'Tab') { e.preventDefault(); ... }`)
- **Issue:** While the palette is open, every Tab keypress is swallowed to toggle Insert/Jump mode, so focus can never move between the search input, result buttons, and close button by keyboard. Combined with no focus trap or focus restore, this contradicts the project's stated accessibility conventions. The shared `Modal` component also lacks a focus trap/restore (lower priority since Tab at least works there).
- **Suggested fix:** Use a different shortcut for mode switching (e.g. Ctrl+Tab or arrow keys on the tab buttons) and leave Tab for focus; add a focus trap to the palette and to `Modal`.
- **Verification:** Open ⌘K, press Tab — focus should move to the next control, not flip modes.

### [SEV-3] `Select` silently ignores the `disabled` option flag — "FULL" rows in FuseModal are selectable
> **FIXED:** added `disabled?: boolean` to the Select option type and forward it to `<option disabled=…>`. FuseModal already passed `disabled: !row.hasSpace`, so full rows are now greyed out and unselectable.
- **File:** client/src/components/ui/Select.tsx:33-37 (option render); client/src/components/panel/FuseModal.tsx:179 (passes `disabled: !row.hasSpace`)
- **Issue:** FuseModal marks full rows as disabled, but `Select`'s option type has no `disabled` field and the render doesn't forward it, so users can pick a full row and only find out via the server's 400 (which the modal doesn't display — the rejection propagates to an unhandled promise).
- **Suggested fix:** Add `disabled?: boolean` to the option type and render `<option disabled={option.disabled}>`.
- **Verification:** Fill a row to `maxFuses`, open Add Breaker — the row's option should be greyed out and unselectable.

### [SEV-3] Widespread un-caught `mutateAsync` calls: failures leave modals open with no feedback
> **FIXED:** added a global React Query `MutationCache.onError` in main.tsx that records an error toast for any rejected mutation. Verified via TanStack docs that the cache callback runs before per-mutation `onError`, so the existing specific toasts (device move/delete, fuse update/delete, with retry buttons) still override the generic one. Now every failed mutation surfaces feedback instead of silently doing nothing.
- **File:** representative: client/src/pages/Dashboard.tsx:17-22, pages/RoomsPage.tsx:258-278, components/panel/PanelTree.tsx:43-50, components/dnd/DndProvider.tsx:54-165, components/ui/UndoToast.tsx:608/616, plus most modal submit handlers
- **Issue:** Most handlers `await x.mutateAsync(...)` with no try/catch. On server error the promise rejects unhandled: the modal stays open, the spinner stops, and nothing tells the user what happened (only device move/delete and fuse update/delete have error toasts via `lastMutation`). `NewPanelDialog.tsx:34-50` shows the correct pattern (catch → inline error).
- **Suggested fix:** Either add a global React Query `MutationCache.onError` that records into the `lastMutation` toast store, or wrap handler bodies in try/catch like NewPanelDialog.
- **Verification:** Stop the server, try deleting a panel from the dashboard — the UI should show an error rather than silently doing nothing (with an unhandled rejection in the console).

### [SEV-3] Load-status thresholds disagree across views for the same fuse
> **FIXED:** added shared `statusOf()`/`isOverloaded()` helpers (single source of truth: safe <70, warning 70–90, danger ≥90) and routed every view through `result.status` instead of ad-hoc `>100`/`>90` checks — panel-summary counters, PanelCard's two counters + getFuseStatus, PhoneList's counter and per-fuse indicator, and RowNode's countOverloaded now all treat ≥90% as danger/overloaded. Decision: "overloaded" == danger (≥90%), matching the red fuse card. Added a shared unit test for the thresholds. 95% now reads danger everywhere.
- **File:** packages/shared/src/utils/load-calculator.ts:50-57 (danger at ≥90); client/src/pages/panel-summary.ts:78-96 (overloaded only >100, warning 70–100); client/src/components/dashboard/PanelCard.tsx:24-26 (danger ≥90); client/src/pages/PhoneList.tsx:14-24 (">90" labelled "overloaded"); RowNode.tsx countOverloaded (>100)
- **Issue:** A fuse at 95% renders as red/danger on its card and in HealthStrip, but the sticky status bar counts it as "warning" (overloaded means >100 there) and PhoneList calls the same 95% "overloaded". The user sees contradictory headline numbers depending on the screen.
- **Suggested fix:** Define shared helpers (e.g. `isOverloaded`, `statusOf`) in load-calculator and use them everywhere; decide whether "overloaded" means >100% or ≥90% and align copy.
- **Verification:** Set a fuse to ~95% load and check the fuse card, sticky bar counters, dashboard card and phone list all agree.

### [SEV-3] Junction-box device route accepts free-form icon/category, bypassing the enum validation
> **FIXED:** exported `iconEnum`/`categoryEnum` from devices.ts and reused them in the junction-box device schema. Verified: `icon:"unicorn"` → 400, `icon:"ceiling-light"` → 201.
- **File:** server/src/routes/junction-boxes.ts:197-205 vs server/src/routes/devices.ts:8-15
- **Issue:** `POST /api/junction-boxes/:id/devices` validates `icon`/`category` as any ≤50-char string while the main devices route enforces enums. Invalid values are stored and fall back to the generic icon in the UI; export/import then propagates them.
- **Suggested fix:** Import the `iconEnum`/`categoryEnum` from a shared module and reuse them here.
- **Verification:** POST a device with `icon: "unicorn"` to the junction-box route — expect 400.

### [SEV-3] Panel hierarchy walker has no cycle guard or depth limit
> **FIXED:** the walk now tracks visited panel ids and throws 409 "Panel hierarchy contains a cycle" instead of looping forever. Verified: after crafting a cycle via a direct DB edit, `GET /api/panels/:id/hierarchy` returns 409, not a hang.
- **File:** server/src/routes/panels.ts:176-202
- **Issue:** `GET /api/panels/:id/hierarchy` walks `parentFuse.panel` upward in an unbounded loop with one query per level. Today the API cannot create a cycle (`updatePanelSchema` has no `parentFuseId`), so this is latent — but a manual DB edit or a future "re-parent panel" feature would hang the request forever. Marked SEV-3 for the uncertainty rather than active breakage.
- **Suggested fix:** Track visited panel ids and break (or cap depth at, say, 20) with a 500/409 on cycle detection.
- **Verification:** Point a panel's `parentFuseId` at one of its own descendant fuses via sqlite3 and request the hierarchy — expect an error response, not a hang.

### [SEV-4] Dead code: MainBreakerNode, PanelBreadcrumbs, calculateLoadFromDevices, deprecated RowNode props
> **DEFERRED:** SEV-4 dead-code deletion spanning multiple files/components; not trivial and out of scope for this pass (per "skip SEV-4 unless trivial"). Note `calculateLoadFromDevices` is now confirmed dead after the threshold refactor (`calculateLoad` no longer duplicates the logic).
- **File:** client/src/components/panel/MainBreakerNode.tsx (266 lines, exported only via the unused barrel components/panel/index.ts); client/src/components/panel/PanelBreadcrumbs.tsx (no importers); packages/shared/src/utils/load-calculator.ts:75-101 (`calculateLoadFromDevices`, no callers); client/src/components/panel/RowNode.tsx:18-22 (`isCollapsed`/`onToggleCollapse` accepted but unused)
- **Issue:** Verified by tracing imports across the repo (including barrels): nothing renders MainBreakerNode or PanelBreadcrumbs, nothing calls `calculateLoadFromDevices`, and the whole `components/panel/index.ts` barrel has zero importers. Dead UI for the main breaker is confusing because the sticky status bar chip replaced it.
- **Suggested fix:** Delete the two components, the legacy helper, the unused barrel, and the deprecated props.
- **Verification:** `npm run typecheck && npm run build` after deletion.

### [SEV-4] `npm run lint` cannot work — eslint is not installed anywhere
> **DEFERRED:** the fix (add a full eslint setup, or remove the advertised scripts) is a tooling-direction decision for the maintainer, not a trivial mechanical change; left as-is per "skip SEV-4 unless trivial".
- **File:** package.json:24 (root `lint` delegates to client); client/package.json:12 (`eslint . --ext ts,tsx ...` with no eslint in any devDependencies)
- **Issue:** The advertised lint script fails with "eslint: not found"; there is also no eslint config file in the repo. Doc/config drift — the script promises a gate that doesn't exist.
- **Suggested fix:** Either add eslint (+ typescript-eslint, react plugins, config) or remove the scripts until linting is actually set up.
- **Verification:** `npm run lint` exits 0 (or the script is gone).

### [SEV-4] Empty DIN-rail slots are focusable "buttons" that ignore the keyboard
> **FIXED (trivial):** added an Enter/Space `onKeyDown` handler to the empty-slot pill so it activates like the real fuse pill.
- **File:** client/src/components/ui/DinPill.tsx:84-97
- **Issue:** The empty-slot pill is a `div` with `role="button"` and `tabIndex={0}` but no `onKeyDown`, so Enter/Space do nothing — violating the project's a11y conventions that real buttons follow elsewhere.
- **Suggested fix:** Use a `<button type="button">` (like the fuse pill) or add an Enter/Space key handler.
- **Verification:** Tab to an empty slot in a collapsed row and press Enter — the row should expand.

### [SEV-4] Printable circuit list empty-state row spans 4 of 5 columns
> **FIXED (trivial):** `colSpan={4}` → `colSpan={5}`.
- **File:** client/src/components/panel/PrintableCircuitList.tsx:172
- **Issue:** The table has five columns (Kurs nr., Vern, Kabel, Hva kursen går til, Merknader) but the "Ingen kurser konfigurert" cell uses `colSpan={4}`, leaving a stray empty cell in the printed NEK document.
- **Suggested fix:** `colSpan={5}`.
- **Verification:** Print an empty panel and check the table renders one full-width row.

### [SEV-4] Unknown `/api/*` GETs return the SPA's index.html with HTTP 200 in production
> **FIXED (trivial):** added `app.all('/api/*', …)` returning a JSON 404 before the static fallback. Verified: `GET /api/nope` → 404 `{"success":false,"message":"Not found"}`.
- **File:** server/src/index.ts:54-60
- **Issue:** The catch-all `app.get('*')` sits after the API routers, so a typo'd or removed API GET route silently returns HTML with 200 instead of a JSON 404 — confusing for the client's `data.data` unwrapping (yields `undefined`) and for debugging.
- **Suggested fix:** Before the static fallback, add `app.all('/api/*', ...)` returning a JSON 404.
- **Verification:** `curl -i localhost:3050/api/nope` returns `404` JSON, while `/panels/abc` still serves the SPA.

### [SEV-4] Room label off-by-one in RoomExpanded; duplicate React keys possible for same-name devices
> **FIXED (trivial):** `Row ${row.position}` → `Row ${row.position + 1}` (matches RowNode); `deviceNames` now carries `{id, name}` so the list keys by device id instead of name. (Line numbers were stale — file is 99 lines.)
- **File:** client/src/components/rooms/RoomExpanded.tsx:698 (`Row ${row.position}` — everywhere else uses `position + 1`); 728 (`key={`${f.fuse.id}-${name}`}` collides when a fuse feeds two devices with identical names)
- **Issue:** The reverse-lens view labels "Row 1" as "Row 0" (template rows start at position 1, hand-created rows at 0, so the display is inconsistent either way); duplicate keys cause React reconciliation warnings/glitches for repeated device names.
- **Suggested fix:** Reuse the same label logic as RowNode; key the list by device id (pass ids through `deviceNames`).
- **Verification:** Expand a room fed by row position 0 and by two "Ceiling Light" devices on one fuse; label reads "Row 1" and no key warning in console.

### [SEV-4] Devices with explicit `sortOrder: 0` get silently re-ordered to the end
> **FIXED (trivial):** `sortOrder` is now optional (no `.default(0)`) and the append-to-end branch checks `=== undefined`, so an explicit `sortOrder: 0` is respected. Verified live: POSTing `sortOrder: 0` to a non-empty socket stores 0.
- **File:** server/src/routes/devices.ts:100-119
- **Issue:** The create route uses `sortOrder === 0` (the schema default) as the "not provided" sentinel, so a caller intentionally inserting at position 0 is moved to max+1 instead.
- **Suggested fix:** Make `sortOrder` optional in the schema (no default) and check `=== undefined`, as the other routes do.
- **Verification:** POST a device with `sortOrder: 0` to a socket that already has devices; it should stay first.

## Category coverage (per review checklist)

1. **Security:** No auth by design (LAN self-hosted) — flagged as context, not a finding. No SQL injection surface (Prisma only, no raw queries), no secrets in code, helmet + CORS configured, `deviceUrl` validated as URL. No SSRF (server makes no outbound fetches). No XSS found (no `dangerouslySetInnerHTML`; user content rendered as text).
2. **Correctness bugs:** See SEV-2 export bug, NEK-field drop, modal re-open, reorder P2002, threshold inconsistencies, move-device parent handling.
3. **Error handling:** Prisma errors unmapped (SEV-2), un-caught `mutateAsync` (SEV-3), export failure swallowed.
4. **Data integrity:** Entrypoint data-loss flag (SEV-1), lossy export (SEV-2), non-transactional check-then-act (SEV-3), cross-panel rowId (SEV-3), undo losing children (SEV-3).
5. **Dead code:** MainBreakerNode, PanelBreadcrumbs, calculateLoadFromDevices, panel barrel, deprecated props (SEV-4) — all usage-traced.
6. **Performance:** No findings worth acting on. `panelIncludes` is a deep eager-load, but for a single-household dataset it is fine; the hierarchy walker's query-per-level is bounded by real panel depth.
7. **Consistency:** Duplicated fuse schema (cause of the NEK bug), duplicated socket-create logic across routes, junction-box device enum drift, threshold drift, `Row ${position}` drift. CLAUDE.md ports/commands match reality; the checked-in ESLint script does not.
8. **Test coverage gaps:** Zero server tests — routes, error handler, export/import, and templates are untested (the export bug would have been caught by one round-trip test). `calculateLoad` itself has no direct unit test (only indirect via dominant-room/slot tests). Client tests cover ui primitives and useBreakpoint only; no tests for hooks' cache invalidation or DndProvider.

## Summary table

| Severity | Finding | File |
|---|---|---|
| SEV-1 | `db push --accept-data-loss` on every production boot, no migrations/backup | docker-entrypoint.sh:5 |
| SEV-2 | Export downloads literal `undefined` — backups broken | server/src/routes/export.ts:52 |
| SEV-2 | Export/import format loses rows, junction boxes, hardwired devices, sub-panels | server/src/routes/export.ts:9-261 |
| SEV-2 | NEK cable fields silently dropped on fuse create (duplicate schema drift) | server/src/routes/panels.ts:256 |
| SEV-2 | Compact DeviceCard modal re-opens on Cancel/X/backdrop (no portal) | client/src/components/device/DeviceCard.tsx:362 |
| SEV-2 | Reorder hits unique constraints → bare 500; Prisma errors unmapped | server/src/routes/rows.ts:72, middleware/error-handler.ts:15 |
| SEV-3 | Fuse-delete undo doesn't restore cascade-deleted children | client/src/hooks/useFuses.ts:100 |
| SEV-3 | Device move can leave two parents; dead guard clause | server/src/routes/devices.ts:146 |
| SEV-3 | Fuse can reference a row in another panel | server/src/routes/fuses.ts:103 |
| SEV-3 | Non-transactional check-then-act (capacity, sub-panel, sortOrder, labels) | server/src/routes/fuses.ts:41 |
| SEV-3 | Cleared text fields never persist (`x \|\| undefined` in modals) | client/src/components/panel/FuseModal.tsx:110 |
| SEV-3 | Command palette swallows Tab; no focus trap | client/src/components/ui/CommandPalette.tsx:54 |
| SEV-3 | Select ignores `disabled` options → full rows selectable | client/src/components/ui/Select.tsx:33 |
| SEV-3 | Un-caught mutateAsync: failures give no user feedback | client/src/pages/Dashboard.tsx:17 et al. |
| SEV-3 | Load thresholds disagree across views | client/src/pages/panel-summary.ts:78 et al. |
| SEV-3 | Junction-box device route bypasses icon/category enums | server/src/routes/junction-boxes.ts:197 |
| SEV-3 | Hierarchy walker unbounded on cycles (latent) | server/src/routes/panels.ts:176 |
| SEV-4 | Dead code: MainBreakerNode, PanelBreadcrumbs, calculateLoadFromDevices | client/src/components/panel/MainBreakerNode.tsx |
| SEV-4 | `npm run lint` broken (eslint not installed) | client/package.json:12 |
| SEV-4 | Empty DIN pill not keyboard-activatable | client/src/components/ui/DinPill.tsx:84 |
| SEV-4 | Print table empty-state colSpan 4/5 | client/src/components/panel/PrintableCircuitList.tsx:172 |
| SEV-4 | Unknown /api/* GETs return index.html 200 | server/src/index.ts:54 |
| SEV-4 | RoomExpanded row label off-by-one; duplicate keys | client/src/components/rooms/RoomExpanded.tsx:698 |
| SEV-4 | Explicit sortOrder 0 overridden on device create | server/src/routes/devices.ts:100 |

## Top 3 fixes, in order

1. **Fix the export unwrap bug (SEV-2, one line) and then the entrypoint data-loss flag (SEV-1).** These two together are the difference between "annoying bug" and "irrecoverable data loss": today a schema change can wipe the panel data and every backup the user made is a junk file. The export fix is trivial (`res.json({ data: exportData, success: true })`); the entrypoint fix (migrations or at least a pre-push backup copy) removes the standing hazard from the documented deploy loop.
2. **Deduplicate the fuse creation schema (SEV-2).** Silent loss of the NEK 400 cable documentation fields defeats one of the app's stated purposes (printable § 514.5.1 circuit lists) and is invisible to the user — they entered the data and it vanished. One shared schema module fixes create, undo-restore, and future drift at once.
3. **Map Prisma errors in the error handler (SEV-2).** It's a small change that upgrades a whole class of failures (reorder conflicts, missing ids, FK violations) from opaque 500s to actionable 4xx responses, and it makes several of the SEV-3 latent issues (sub-panel race, cross-panel rows once validated) fail loudly and correctly instead of mysteriously.

## Not Reviewed

- `package-lock.json`, `skills-lock.json`, `.agents/` (generated/tooling, per instructions)
- `client/src/index.css`, Tailwind theme tokens (styling only; `tailwind.config.js` was skimmed for token references, not audited)
- `client/src/components/device/DeviceIcon.tsx` (icon-name → lucide mapping, skimmed only)
- Test files were read for coverage assessment, not line-by-line review
- `.claude/settings.local.json` (local tool config, not application source)
- TriliumNext documentation sync was skipped (read-only review; no project change to document)

## Fix Session Summary

Worked SEV-1 → SEV-2 → SEV-3 in order, then the trivial SEV-4s. Every finding
was re-verified against the current code before touching anything; none were
invalid (a couple carried stale line numbers — DeviceCard and RoomExpanded had
been shortened since the review — but the defects themselves were real, noted
inline). Baseline was 71 passing tests; after the session, **84 pass** (added
Modal, DeviceCard, and load-calculator threshold tests) with a clean typecheck
and production build across all three workspaces. One finding surfaced a real
bug in its own suggested fix: the DeviceCard modal portal alone does **not**
stop the re-open because React re-propagates a portal's synthetic events
through the React tree — caught by a regression test, fixed structurally.

### Fixed

**SEV-1**
- Docker entrypoint: timestamped SQLite backup (keep 10) before schema sync; dropped `--accept-data-loss`.

**SEV-2**
- Export unwrap: response wrapped as `{ data, success }`; export failures surfaced in Settings UI. (live round-trip verified)
- Export/import model coverage: full tree (rows, all fuse fields, junction boxes, hardwired devices, sub-panel links, room code) mirrored; import rewritten with a sub-panel relink pass; v3.0.0. (identical seed→export→wipe→import snapshots)
- NEK cable fields accepted on fuse create (panels.ts schema drift closed).
- Compact DeviceCard modal no longer re-opens on Cancel/X/backdrop (structural move + `createPortal`; regression test).
- Prisma errors mapped in the error handler: P2002→409, P2025→404, P2003→400. (live verified)

**SEV-3**
- Device move writes all three parent FKs (no double-parent); dead guard clause removed.
- Fuse create/update reject a row from another panel.
- Junction-box device route reuses the shared icon/category enums.
- Hierarchy walker guards against cycles (409, no hang).
- Cleared text fields persist as null (modals send null; server schemas + shared types nullable).
- Select honors `disabled` options (FULL rows unselectable).
- Load-status thresholds unified via shared `statusOf`/`isOverloaded` across all views (threshold unit test).
- Fuse-delete undo copy is honest about lost children; undo now offered for unassigned fuses too.
- Command palette no longer hijacks Tab; focus trap + focus restore added.
- Global `MutationCache.onError` toast so failed mutations always give feedback.
- Panel fuse-create check-then-act made transactional.

**SEV-4 (trivial only)**
- Print empty-state `colSpan` 4→5; unknown `/api/*`→JSON 404; explicit `sortOrder: 0` respected; empty DIN pill keyboard-activatable; RoomExpanded row label off-by-one + device-id keys.

### Disputed

- None. All findings reproduced.

### Deferred

- **[SEV-3] Fully transactional check-then-act everywhere + max-suffix labels** — did the highest-value path (fuse-create); the remaining socket/JB sortOrder paths and the room-count→max-suffix label change are low-value for single-writer SQLite and the label change alters product semantics. Sub-panel/slot/position races are already guarded by DB unique constraints (now 409s).
- **[SEV-4] Dead-code deletion** (MainBreakerNode, PanelBreadcrumbs, `calculateLoadFromDevices`, unused barrel, deprecated props) — multi-file cleanup, not trivial.
- **[SEV-4] `npm run lint` broken** — adding an eslint setup vs. removing the scripts is a maintainer tooling decision.
- **Shared `Modal` focus trap** — the finding's lower-priority sub-item (Tab already works there); only the command palette trap was added.

### Verification notes

- Server has no test harness, so SEV-1/2/3 server fixes were verified by driving a live `tsx` server against throwaway SQLite DBs (round-trips, error codes, field clearing, cross-panel/capacity rejects, cycle guard). Scripts live in the session scratchpad.
- `npm run typecheck`, `npm run test` (84 passing), and `npm run build` are all green.
- Docker rebuild for the SEV-1 entrypoint was not run here (no Docker in this session); the shell logic was syntax-checked and its backup/prune path exercised locally.
- TriliumNext docs were not updated in this pass.
