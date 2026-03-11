# FuseMapper - Claude Development Guide

## Development Procedure

When a new feature or fix has been done:

1. **Make changes** - Implement the feature or fix
2. **Rebuild the local Docker container** - `docker compose build`
3. **Start the container** - `docker compose up -d`
4. **Check the logs** - `docker compose logs` - Verify everything works as it should
5. **Push the changes to GitHub** - `git add . && git commit -m "message" && git push`

**IMPORTANT**: Always verify the container is running properly (step 4) before pushing to GitHub.

## Quick Commands

```bash
# Development (local)
npm install
npm run db:generate
npm run db:push
npm run dev

# Docker build and deploy
docker compose build
docker compose up -d
docker compose logs

# Type checking
npm run typecheck

# Full build
npm run build
```

## Project Structure

- `packages/shared/` - Shared types, constants, and utilities
- `server/` - Express API with Prisma ORM (SQLite)
- `client/` - React frontend with Vite and Tailwind

## Ports

- Development: Frontend at `:5173`, API at `:3001`
- Production Docker: App at `:3050` (mapped to internal `:3000`)

## Key Files

- `server/prisma/schema.prisma` - Database schema
- `packages/shared/src/constants/device-presets.ts` - Device presets
- `packages/shared/src/utils/load-calculator.ts` - Fuse load calculation and status thresholds
- `client/src/App.tsx` - Routes (includes 404 catch-all)
- `client/src/components/layout/AppShell.tsx` - Sidebar and mobile layout shell
- `client/src/components/panel/PanelTree.tsx` - Main panel visualization with rows and legend
- `client/src/components/panel/FuseNode.tsx` - Individual fuse card with load indicators
- `client/src/components/panel/RowNode.tsx` - Row with collapse/expand and summary
- `client/src/components/device/DevicePalette.tsx` - Draggable device sidebar
- `client/src/components/dnd/DndProvider.tsx` - Drag-and-drop context
- `client/src/components/ui/Modal.tsx` - Shared modal component (ARIA accessible)

## Architecture Notes

### API Structure
- Server routes in `server/src/routes/` (panels, rooms, fuses, export)
- API client in `client/src/api/client.ts` - wraps fetch, extracts `data.data` from responses
- React Query hooks in `client/src/hooks/` - one file per resource (useRooms, usePanels, etc.)

### Panel Hierarchy
- Panels can be sub-panels via `parentFuseId` on the Panel model
- Sub-panels are fed from a fuse in the parent panel
- `parentFuseId` is returned in panel list responses (used for sub-panel badge on dashboard)

### Load Calculation
- Thresholds: safe (<70%), warning (70-90%), danger (>90%)
- Fuse cards show colored backgrounds: green (safe), amber (warning), red (overloaded >100%)
- Load bar + percentage shown when fuse has devices assigned
- Collapsed rows show warning triangle if any fuse is overloaded

### Device Palette
- Collapsible via floating toggle button (bottom-right)
- Desktop: renders as sidebar when open
- Mobile: renders as bottom sheet overlay

### Git Push
- SSH may fail; use `gh` CLI with HTTPS as fallback:
  `git remote set-url origin https://github.com/jumpingmushroom/FuseMapper.git`
  Then restore SSH URL after push.

## Accessibility Conventions
- All icon-only buttons must have `aria-label` attributes
- Modal component uses `role="dialog"`, `aria-modal="true"`, `aria-labelledby`
- Close buttons use `aria-label="Close dialog"`
