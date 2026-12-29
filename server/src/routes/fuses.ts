import { Router } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db.js';
import { ApiError } from '../middleware/error-handler.js';
import { findSlotConflict, generateJunctionBoxLabel, generateSocketLabel, usedSlots } from '@fusemapper/shared';

const router = Router();

const fuseTypeEnum = z.enum(['MCB', 'RCBO', 'RCD', 'MAIN', 'SPD', 'DIN_DEVICE']);
const curveTypeEnum = z.enum(['B', 'C', 'D']).nullable();
const spdClassEnum = z.enum(['Type1', 'Type2', 'Type3']).nullable();

const createFuseSchema = z.object({
  panelId: z.string(),
  rowId: z.string().optional(),
  label: z.string().max(100).nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
  slotNumber: z.number().int().min(1).max(999).optional(),
  poles: z.number().int().min(1).max(4).default(1),
  amperage: z.number().int().min(1).max(125).optional(),
  type: fuseTypeEnum.default('MCB'),
  curveType: curveTypeEnum.optional(),
  manufacturer: z.string().max(100).nullable().optional(),
  model: z.string().max(100).nullable().optional(),
  isActive: z.boolean().default(true),
  color: z.string().max(20).optional(),
  notes: z.string().max(500).nullable().optional(),
  deviceUrl: z.union([z.string().url().max(500), z.literal('')]).nullable().optional(),
  // SPD-specific fields
  spdVoltageRating: z.number().int().min(100).max(1000).optional(),
  spdSurgeCurrentRating: z.number().int().min(1).max(200).optional(),
  spdClass: spdClassEnum.optional(),
  // NEK 400:2022 § 514.5.1 required fields
  cableCrossSection: z.string().max(50).nullable().optional(),
  circuitLength: z.number().int().min(0).max(9999).optional(),
});

// null clears a value the breaker already has
const updateFuseSchema = createFuseSchema.partial().omit({ panelId: true }).extend({
  rowId: createFuseSchema.shape.rowId.nullable(),
  slotNumber: createFuseSchema.shape.slotNumber.nullable(),
  spdVoltageRating: createFuseSchema.shape.spdVoltageRating.nullable(),
  spdSurgeCurrentRating: createFuseSchema.shape.spdSurgeCurrentRating.nullable(),
  circuitLength: createFuseSchema.shape.circuitLength.nullable(),
});

type Tx = Prisma.TransactionClient;

// Rejects a breaker that doesn't fit in the row. `fuseId` is the breaker being
// updated, so its current poles aren't counted twice.
export async function assertRowHasSpace(tx: Tx, panelId: string, rowId: string, poles: number, fuseId?: string) {
  const row = await tx.row.findUnique({
    where: { id: rowId },
    include: { fuses: { select: { id: true, poles: true } } },
  });

  if (!row) {
    throw new ApiError(404, 'Row not found');
  }
  if (row.panelId !== panelId) {
    throw new ApiError(400, 'Row belongs to a different panel');
  }
  if (usedSlots(row.fuses.filter(f => f.id !== fuseId)) + poles > row.maxFuses) {
    throw new ApiError(
      400,
      `Not enough space in this row: ${usedSlots(row.fuses)} of ${row.maxFuses} slots are used. Increase the row's slots or choose another row.`
    );
  }
}

// Rejects a breaker that would overlap another one in the panel. `ignoreIds`
// lists breakers it may overlap (itself, or legacy overlaps on restore).
export async function assertSlotFree(tx: Tx, panelId: string, slotNumber: number, poles: number, ignoreIds: string[] = []) {
  const others = await tx.fuse.findMany({
    where: { panelId, id: { notIn: ignoreIds } },
    select: { id: true, label: true, slotNumber: true, poles: true },
  });
  const conflict = findSlotConflict(others, slotNumber, poles);
  if (!conflict) return;

  const first = conflict.slotNumber!;
  const owner = conflict.label?.trim() ? `"${conflict.label.trim()}"` : 'an unnamed breaker';
  const range = conflict.poles > 1 ? ` (slots ${first}–${first + conflict.poles - 1})` : '';
  throw new ApiError(
    409,
    `Slot ${Math.max(slotNumber, first)} is already used by ${owner}${range}. Choose another slot.`
  );
}

// Standard includes for fuse queries
const fuseIncludes = {
  sockets: {
    include: {
      devices: {
        include: { room: true },
        orderBy: { sortOrder: 'asc' as const },
      },
      room: true,
    },
    orderBy: { sortOrder: 'asc' as const },
  },
  hardwiredDevices: {
    include: { room: true },
    orderBy: { sortOrder: 'asc' as const },
  },
};

// GET /api/fuses/:id - Get single fuse
router.get('/:id', async (req, res, next) => {
  try {
    const fuse = await prisma.fuse.findUnique({
      where: { id: req.params.id },
      include: fuseIncludes,
    });

    if (!fuse) {
      throw new ApiError(404, 'Breaker not found');
    }

    res.json({ data: fuse, success: true });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/fuses/:id - Update fuse
router.patch('/:id', async (req, res, next) => {
  try {
    const data = updateFuseSchema.parse(req.body);

    const fuse = await prisma.$transaction(async (tx) => {
      const existing = await tx.fuse.findUnique({
        where: { id: req.params.id },
        select: { panelId: true, rowId: true, slotNumber: true, poles: true },
      });
      if (!existing) {
        throw new ApiError(404, 'Breaker not found');
      }
      const { rowId, slotNumber, poles } = {
        rowId: data.rowId === undefined ? existing.rowId : data.rowId,
        slotNumber: data.slotNumber === undefined ? existing.slotNumber : data.slotNumber,
        poles: data.poles ?? existing.poles,
      };

      // Only check what changes, so legacy overlaps and over-full rows stay editable.
      if (rowId && (rowId !== existing.rowId || poles > existing.poles)) {
        await assertRowHasSpace(tx, existing.panelId, rowId, poles, req.params.id);
      }
      if (slotNumber && (slotNumber !== existing.slotNumber || poles !== existing.poles)) {
        await assertSlotFree(tx, existing.panelId, slotNumber, poles, [req.params.id]);
      }

      return tx.fuse.update({
        where: { id: req.params.id },
        data,
        include: fuseIncludes,
      });
    });
    res.json({ data: fuse, success: true });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/fuses/:id/reorder - Reorder fuse
router.patch('/:id/reorder', async (req, res, next) => {
  try {
    const { sortOrder } = z.object({ sortOrder: z.number().int().min(0) }).parse(req.body);

    const fuse = await prisma.fuse.update({
      where: { id: req.params.id },
      data: { sortOrder },
      include: fuseIncludes,
    });
    res.json({ data: fuse, success: true });
  } catch (error) {
    next(error);
  }
});

// Everything deleted along with a fuse, so it can be restored
const snapshotIncludes = {
  sockets: { include: { devices: true } },
  junctionBoxes: { include: { sockets: { include: { devices: true } }, devices: true } },
  hardwiredDevices: true,
  subPanel: { select: { id: true } },
};

// DELETE /api/fuses/:id - Delete fuse, returning a snapshot for /restore
router.delete('/:id', async (req, res, next) => {
  try {
    const snapshot = await prisma.$transaction(async (tx) => {
      const fuse = await tx.fuse.findUnique({
        where: { id: req.params.id },
        include: snapshotIncludes,
      });
      if (!fuse) {
        throw new ApiError(404, 'Breaker not found');
      }
      const { subPanel, ...rest } = fuse;

      // Legacy breakers may already overlap this one; that must not block undo.
      const others = await tx.fuse.findMany({
        where: { panelId: fuse.panelId, id: { not: fuse.id } },
        select: { id: true, slotNumber: true, poles: true },
      });
      const overlappingFuseIds = fuse.slotNumber === null
        ? []
        : others.filter(f => findSlotConflict([f], fuse.slotNumber!, fuse.poles)).map(f => f.id);

      await tx.fuse.delete({ where: { id: fuse.id } });
      return { ...rest, subPanelId: subPanel?.id ?? null, overlappingFuseIds };
    });
    res.json({ data: snapshot, success: true });
  } catch (error) {
    next(error);
  }
});

// Deliberately without the create limits: imported or older data may exceed
// them, and a breaker that could be deleted must also be restorable.
const nullableString = z.string().nullable().default(null);
const nullableInt = z.number().int().nullable().default(null);

const restoreBase = {
  id: z.string().min(1),
  sortOrder: z.number().int().default(0),
  notes: nullableString,
  createdAt: z.coerce.date().optional(),
};
const restoreDeviceSchema = z.object({
  ...restoreBase,
  name: z.string(),
  icon: z.string(),
  category: z.string(),
  roomId: nullableString,
  estimatedWattage: nullableInt,
  isHardwired: z.boolean(),
});
const restoreSocketSchema = z.object({
  ...restoreBase,
  label: nullableString,
  roomId: nullableString,
  devices: z.array(restoreDeviceSchema).default([]),
});
const restoreFuseSchema = z.object({
  ...restoreBase,
  panelId: z.string(),
  rowId: nullableString,
  label: nullableString,
  slotNumber: nullableInt,
  poles: z.number().int().min(1),
  amperage: nullableInt,
  type: z.string(),
  curveType: nullableString,
  manufacturer: nullableString,
  model: nullableString,
  isActive: z.boolean(),
  color: nullableString,
  deviceUrl: nullableString,
  spdVoltageRating: nullableInt,
  spdSurgeCurrentRating: nullableInt,
  spdClass: nullableString,
  cableCrossSection: nullableString,
  circuitLength: nullableInt,
  sockets: z.array(restoreSocketSchema).default([]),
  junctionBoxes: z.array(restoreSocketSchema.extend({
    sockets: z.array(restoreSocketSchema).default([]),
  })).default([]),
  hardwiredDevices: z.array(restoreDeviceSchema).default([]),
  subPanelId: nullableString,
  overlappingFuseIds: z.array(z.string()).default([]),
});

// POST /api/fuses/restore - Undo a delete, from the snapshot DELETE returned
router.post('/restore', async (req, res, next) => {
  try {
    const { sockets, junctionBoxes, hardwiredDevices, subPanelId, overlappingFuseIds, ...fuseData } =
      restoreFuseSchema.parse(req.body);
    const fuseId = fuseData.id;

    const fuse = await prisma.$transaction(async (tx) => {
      if (!await tx.panel.findUnique({ where: { id: fuseData.panelId } })) {
        throw new ApiError(404, 'The panel this breaker belonged to no longer exists.');
      }
      if (await tx.fuse.findUnique({ where: { id: fuseId } })) {
        throw new ApiError(409, 'This breaker has already been restored.');
      }
      if (fuseData.slotNumber !== null) {
        await assertSlotFree(tx, fuseData.panelId, fuseData.slotNumber, fuseData.poles, overlappingFuseIds);
      }

      // The row or rooms may have been deleted since.
      const row = fuseData.rowId
        ? await tx.row.findFirst({ where: { id: fuseData.rowId, panelId: fuseData.panelId } })
        : null;
      const roomIds = new Set((await tx.room.findMany({ select: { id: true } })).map(r => r.id));
      const liveRoomId = (id: string | null) => (id && roomIds.has(id) ? id : null);

      await tx.fuse.create({ data: { ...fuseData, rowId: row?.id ?? null } });

      type Parent = { socketId?: string; junctionBoxId?: string; fuseId?: string };
      // By id, because a device with two parents is listed under both.
      const devices = new Map<string, z.infer<typeof restoreDeviceSchema> & Parent>();
      const addDevices = (list: z.infer<typeof restoreDeviceSchema>[], parent: Parent) => {
        for (const device of list) devices.set(device.id, { ...devices.get(device.id), ...device, ...parent });
      };
      const createSockets = async (list: z.infer<typeof restoreSocketSchema>[], parent: Parent) => {
        for (const { devices: socketDevices, ...socket } of list) {
          await tx.socket.create({ data: { ...socket, ...parent, roomId: liveRoomId(socket.roomId) } });
          addDevices(socketDevices, { socketId: socket.id });
        }
      };

      await createSockets(sockets, { fuseId });
      for (const { sockets: boxSockets, devices: boxDevices, ...box } of junctionBoxes) {
        await tx.junctionBox.create({ data: { ...box, fuseId, roomId: liveRoomId(box.roomId) } });
        await createSockets(boxSockets, { junctionBoxId: box.id });
        addDevices(boxDevices, { junctionBoxId: box.id });
      }
      addDevices(hardwiredDevices, { fuseId });

      for (const device of devices.values()) {
        const existing = await tx.device.findUnique({ where: { id: device.id } });
        if (!existing) {
          await tx.device.create({ data: { ...device, roomId: liveRoomId(device.roomId) } });
        } else if (!existing.socketId && !existing.junctionBoxId && !existing.fuseId) {
          // Socket devices survive the delete without a parent. One that has
          // been placed somewhere else since stays there.
          await tx.device.update({
            where: { id: device.id },
            data: { socketId: device.socketId, junctionBoxId: device.junctionBoxId, fuseId: device.fuseId },
          });
        }
      }

      if (subPanelId) {
        await tx.panel.updateMany({
          where: { id: subPanelId, parentFuseId: null, NOT: { id: fuseData.panelId } },
          data: { parentFuseId: fuseId },
        });
      }

      return tx.fuse.findUnique({ where: { id: fuseId }, include: { ...snapshotIncludes, subPanel: true } });
    });
    res.status(201).json({ data: fuse, success: true });
  } catch (error) {
    next(error);
  }
});

// POST /api/fuses/:fuseId/sockets - Create socket in chain
const createSocketSchema = z.object({
  fuseId: z.string(),
  label: z.string().max(100).optional(),
  sortOrder: z.number().int().min(0).optional(),
  roomId: z.string().optional(),
  notes: z.string().max(500).optional(),
});

router.post('/:fuseId/sockets', async (req, res, next) => {
  try {
    const data = createSocketSchema.parse({
      ...req.body,
      fuseId: req.params.fuseId,
    });

    // Verify fuse exists
    const fuse = await prisma.fuse.findUnique({
      where: { id: data.fuseId },
    });

    if (!fuse) {
      throw new ApiError(404, 'Breaker not found');
    }

    // Auto-increment sortOrder if not provided
    if (data.sortOrder === undefined) {
      const maxOrder = await prisma.socket.aggregate({
        where: { fuseId: data.fuseId },
        _max: { sortOrder: true },
      });
      data.sortOrder = (maxOrder._max.sortOrder ?? -1) + 1;
    }

    // Auto-generate label if not provided and room is assigned
    if (!data.label && data.roomId) {
      const room = await prisma.room.findUnique({
        where: { id: data.roomId },
      });

      if (room) {
        // Count existing sockets in this room
        const roomSocketCount = await prisma.socket.count({
          where: { roomId: data.roomId },
        });

        data.label = generateSocketLabel(
          room.code,
          room.name,
          roomSocketCount + 1
        );
      }
    }

    const socket = await prisma.socket.create({
      data,
      include: {
        devices: {
          include: { room: true },
          orderBy: { sortOrder: 'asc' },
        },
        room: true,
      },
    });
    res.status(201).json({ data: socket, success: true });
  } catch (error) {
    next(error);
  }
});

// POST /api/fuses/:fuseId/junction-boxes - Create junction box
const createJunctionBoxSchema = z.object({
  fuseId: z.string(),
  label: z.string().max(100).optional(),
  sortOrder: z.number().int().min(0).optional(),
  roomId: z.string().optional(),
  notes: z.string().max(500).optional(),
});

router.post('/:fuseId/junction-boxes', async (req, res, next) => {
  try {
    const data = createJunctionBoxSchema.parse({
      ...req.body,
      fuseId: req.params.fuseId,
    });

    // Verify fuse exists
    const fuse = await prisma.fuse.findUnique({
      where: { id: data.fuseId },
    });

    if (!fuse) {
      throw new ApiError(404, 'Breaker not found');
    }

    // Auto-increment sortOrder if not provided
    if (data.sortOrder === undefined) {
      const maxOrder = await prisma.junctionBox.aggregate({
        where: { fuseId: data.fuseId },
        _max: { sortOrder: true },
      });
      data.sortOrder = (maxOrder._max.sortOrder ?? -1) + 1;
    }

    // Auto-generate label if not provided and room is assigned
    if (!data.label && data.roomId) {
      const room = await prisma.room.findUnique({
        where: { id: data.roomId },
      });

      if (room) {
        // Count existing junction boxes in this room
        const roomJunctionBoxCount = await prisma.junctionBox.count({
          where: { roomId: data.roomId },
        });

        data.label = generateJunctionBoxLabel(
          room.code,
          room.name,
          roomJunctionBoxCount + 1
        );
      }
    }

    const junctionBox = await prisma.junctionBox.create({
      data,
      include: {
        sockets: {
          include: {
            devices: {
              include: { room: true },
              orderBy: { sortOrder: 'asc' },
            },
            room: true,
          },
          orderBy: { sortOrder: 'asc' },
        },
        devices: {
          include: { room: true },
          orderBy: { sortOrder: 'asc' },
        },
        room: true,
      },
    });
    res.status(201).json({ data: junctionBox, success: true });
  } catch (error) {
    next(error);
  }
});

// POST /api/fuses/:fuseId/subpanel - Create sub-panel linked to fuse
const createSubPanelSchema = z.object({
  name: z.string().min(1).max(100),
  feedAmperage: z.number().int().min(1).max(1000),
  location: z.string().max(200).optional(),
});

router.post('/:fuseId/subpanel', async (req, res, next) => {
  try {
    const data = createSubPanelSchema.parse(req.body);
    const fuseId = req.params.fuseId;

    // Verify fuse exists
    const fuse = await prisma.fuse.findUnique({
      where: { id: fuseId },
      include: { subPanel: true },
    });

    if (!fuse) {
      throw new ApiError(404, 'Breaker not found');
    }

    // Check if fuse already has a sub-panel
    if (fuse.subPanel) {
      throw new ApiError(400, 'This breaker already has a sub-panel connected');
    }

    // Validate feed amperage doesn't exceed fuse amperage
    if (fuse.amperage && data.feedAmperage > fuse.amperage) {
      throw new ApiError(
        400,
        `Sub-panel feed amperage (${data.feedAmperage}A) cannot exceed breaker amperage (${fuse.amperage}A)`
      );
    }

    // Create the sub-panel
    const panel = await prisma.panel.create({
      data: {
        name: data.name,
        location: data.location,
        parentFuseId: fuseId,
        feedAmperage: data.feedAmperage,
      },
      include: {
        rows: {
          include: {
            fuses: {
              include: {
                sockets: {
                  include: {
                    devices: {
                      include: { room: true },
                      orderBy: { sortOrder: 'asc' },
                    },
                    room: true,
                  },
                  orderBy: { sortOrder: 'asc' },
                },
              },
            },
          },
        },
        fuses: {
          include: {
            sockets: {
              include: {
                devices: {
                  include: { room: true },
                  orderBy: { sortOrder: 'asc' },
                },
                room: true,
              },
              orderBy: { sortOrder: 'asc' },
            },
          },
        },
      },
    });

    res.status(201).json({ data: panel, success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
