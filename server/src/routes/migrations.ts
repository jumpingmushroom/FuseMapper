import { Router } from 'express';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ApiError } from '../middleware/error-handler.js';
import type { RoomColorMigrationLog } from '@fusemapper/shared';

const router = Router();

const LOG_PATH = path.resolve(
  process.env.ROOM_COLOR_MIGRATION_PATH ?? '/app/server/data/room-color-migration.json'
);

async function readLog(): Promise<RoomColorMigrationLog> {
  if (!existsSync(LOG_PATH)) throw new ApiError(404, 'No migration log found');
  const raw = await readFile(LOG_PATH, 'utf8');
  return JSON.parse(raw) as RoomColorMigrationLog;
}

async function writeLog(log: RoomColorMigrationLog): Promise<void> {
  await writeFile(LOG_PATH, JSON.stringify(log, null, 2), 'utf8');
}

// GET /api/migrations/room-colors
router.get('/room-colors', async (_req, res, next) => {
  try {
    // A fresh install never ran the migration; null means nothing to show.
    const log = existsSync(LOG_PATH) ? await readLog() : null;
    res.json({ data: log, success: true });
  } catch (err) {
    next(err);
  }
});

const overrideSchema = z.object({
  after: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

// PUT /api/migrations/room-colors/:id
router.put('/room-colors/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { after } = overrideSchema.parse(req.body);

    const log = await readLog();
    const entry = log.updates.find(u => u.id === id);
    if (!entry) throw new ApiError(404, 'Migration entry not found');

    await prisma.room.update({ where: { id }, data: { color: after } });
    entry.after = after as typeof entry.after;
    await writeLog(log);

    res.json({ data: entry, success: true });
  } catch (err) {
    next(err);
  }
});

// POST /api/migrations/room-colors/dismiss
router.post('/room-colors/dismiss', async (_req, res, next) => {
  try {
    const log = await readLog();
    log.dismissedAt = new Date().toISOString();
    await writeLog(log);
    res.json({ data: log, success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
