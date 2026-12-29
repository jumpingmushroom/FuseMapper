import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { ApiError } from '../middleware/error-handler.js';
import { generateRoomCode } from '@fusemapper/shared';

const router = Router();

const createRoomSchema = z.object({
  name: z.string().trim().min(1).max(100),
  code: z.string().max(10).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#6B7280'),
});

const updateRoomSchema = createRoomSchema.partial();

// SQLite only ignores case for ASCII, so names are compared here to cover æøå.
const nameKey = (name: string) => name.trim().normalize('NFC').toLowerCase();

async function assertRoomNameFree(tx: Prisma.TransactionClient, name: string) {
  const rooms = await tx.room.findMany({ select: { name: true } });
  const taken = rooms.find(r => nameKey(r.name) === nameKey(name));
  if (taken) {
    throw new ApiError(409, `A room named "${taken.name.trim()}" already exists.`);
  }
}

// Number of devices per room, matching the device list shown for a room: a
// device without its own room inherits its socket's, then its junction box's,
// and only devices on a breaker placed in a row count.
async function countDevicesByRoom() {
  const fuse = { select: { rowId: true } };
  const junctionBox = { select: { roomId: true, fuse } };
  const devices = await prisma.device.findMany({
    select: {
      roomId: true,
      fuse,
      junctionBox,
      socket: { select: { roomId: true, fuse, junctionBox } },
    },
  });

  const counts = new Map<string, number>();
  for (const { roomId, fuse, junctionBox, socket } of devices) {
    const box = socket?.junctionBox ?? junctionBox;
    const feed = socket?.fuse ?? box?.fuse ?? fuse;
    const effective = roomId ?? socket?.roomId ?? box?.roomId;
    if (feed?.rowId && effective) counts.set(effective, (counts.get(effective) ?? 0) + 1);
  }
  return counts;
}

// GET /api/rooms - List all rooms
router.get('/', async (_req, res, next) => {
  try {
    const [rooms, counts] = await Promise.all([
      prisma.room.findMany({ orderBy: { name: 'asc' } }),
      countDevicesByRoom(),
    ]);
    res.json({
      data: rooms.map(room => ({ ...room, _count: { devices: counts.get(room.id) ?? 0 } })),
      success: true,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/rooms/:id - Get single room
router.get('/:id', async (req, res, next) => {
  try {
    const room = await prisma.room.findUnique({
      where: { id: req.params.id },
      include: {
        devices: {
          orderBy: { name: 'asc' },
        },
      },
    });

    if (!room) {
      throw new ApiError(404, 'Room not found');
    }

    res.json({ data: room, success: true });
  } catch (error) {
    next(error);
  }
});

// POST /api/rooms - Create room
router.post('/', async (req, res, next) => {
  try {
    const data = createRoomSchema.parse(req.body);

    // Auto-generate room code if not provided
    if (!data.code && data.name) {
      data.code = generateRoomCode(data.name);
    }

    const room = await prisma.$transaction(async (tx) => {
      await assertRoomNameFree(tx, data.name);
      return tx.room.create({ data });
    });
    res.status(201).json({ data: room, success: true });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/rooms/:id - Update room
router.patch('/:id', async (req, res, next) => {
  try {
    const data = updateRoomSchema.parse(req.body);

    // Auto-generate room code if name changed but code not provided
    if (data.name && !data.code) {
      data.code = generateRoomCode(data.name);
    }

    const room = await prisma.$transaction(async (tx) => {
      const existing = await tx.room.findUnique({ where: { id: req.params.id } });
      if (!existing) {
        throw new ApiError(404, 'Room not found');
      }
      // Only on an actual rename, so imported duplicates stay editable.
      if (data.name && nameKey(data.name) !== nameKey(existing.name)) {
        await assertRoomNameFree(tx, data.name);
      }
      return tx.room.update({ where: { id: req.params.id }, data });
    });
    res.json({ data: room, success: true });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/rooms/:id - Delete room
router.delete('/:id', async (req, res, next) => {
  try {
    await prisma.room.delete({
      where: { id: req.params.id },
    });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
