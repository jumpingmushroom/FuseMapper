import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ApiError } from '../middleware/error-handler.js';
import type { ExportData, ImportResult } from '@fusemapper/shared';

const router = Router();

// Full export tree — mirrors the shape reconstructed on import. Every level a
// panel can hold (rows, all fuse fields, junction boxes with their sockets and
// direct devices, hardwired devices, sub-panel links) is included so a
// round-trip restores the panel, not a skeleton.
const exportPanelIncludes = {
  rows: {
    orderBy: { position: 'asc' as const },
  },
  fuses: {
    include: {
      sockets: {
        include: {
          devices: { orderBy: { sortOrder: 'asc' as const } },
        },
        orderBy: { sortOrder: 'asc' as const },
      },
      junctionBoxes: {
        include: {
          sockets: {
            include: {
              devices: { orderBy: { sortOrder: 'asc' as const } },
            },
            orderBy: { sortOrder: 'asc' as const },
          },
          devices: { orderBy: { sortOrder: 'asc' as const } },
        },
        orderBy: { sortOrder: 'asc' as const },
      },
      hardwiredDevices: { orderBy: { sortOrder: 'asc' as const } },
    },
    orderBy: { sortOrder: 'asc' as const },
  },
};

// GET /api/export - Export all data
router.get('/export', async (_req, res, next) => {
  try {
    const panels = await prisma.panel.findMany({
      include: exportPanelIncludes,
      orderBy: { createdAt: 'desc' },
    });

    const rooms = await prisma.room.findMany({
      orderBy: { name: 'asc' },
    });

    // Truly unassigned devices only — not attached to a socket, fuse, or
    // junction box (those are exported inside their parent panel).
    const unassignedDevices = await prisma.device.findMany({
      where: { socketId: null, fuseId: null, junctionBoxId: null },
      orderBy: { name: 'asc' },
    });

    const exportData: ExportData = {
      version: '3.0.0',
      exportedAt: new Date().toISOString(),
      panels: panels as unknown as ExportData['panels'],
      rooms: rooms as unknown as ExportData['rooms'],
      unassignedDevices: unassignedDevices as unknown as ExportData['unassignedDevices'],
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=fusemapper-export-${new Date().toISOString().split('T')[0]}.json`);
    res.json({ data: exportData, success: true });
  } catch (error) {
    next(error);
  }
});

// Device shape — used at every parent level (socket, junction box, fuse, unassigned)
const deviceSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  icon: z.string(),
  category: z.string(),
  roomId: z.string().nullable().optional(),
  estimatedWattage: z.number().nullable().optional(),
  isHardwired: z.boolean().optional(),
  notes: z.string().nullable().optional(),
  sortOrder: z.number().optional(),
});

const socketSchema = z.object({
  id: z.string().optional(),
  label: z.string().nullable().optional(),
  sortOrder: z.number().optional(),
  roomId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  devices: z.array(deviceSchema).optional(),
});

const junctionBoxSchema = z.object({
  id: z.string().optional(),
  label: z.string().nullable().optional(),
  sortOrder: z.number().optional(),
  roomId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  sockets: z.array(socketSchema).optional(),
  devices: z.array(deviceSchema).optional(),
});

// Import validation schema — accepts the full 3.0.0 tree while remaining
// backward-compatible with older exports (all extended fields are optional).
const importSchema = z.object({
  version: z.string(),
  exportedAt: z.string(),
  panels: z.array(z.object({
    id: z.string().optional(),
    name: z.string(),
    location: z.string().nullable().optional(),
    mainBreakerAmperage: z.number().nullable().optional(),
    mainBreakerType: z.string().nullable().optional(),
    mainBreakerPoles: z.number().optional(),
    mainBreakerCurveType: z.string().nullable().optional(),
    mainBreakerManufacturer: z.string().nullable().optional(),
    mainBreakerModel: z.string().nullable().optional(),
    mainBreakerNotes: z.string().nullable().optional(),
    mainBreakerDeviceUrl: z.string().nullable().optional(),
    mainBreakerColor: z.string().nullable().optional(),
    mainBreakerIsActive: z.boolean().optional(),
    parentFuseId: z.string().nullable().optional(),
    feedAmperage: z.number().nullable().optional(),
    rows: z.array(z.object({
      id: z.string().optional(),
      label: z.string().nullable().optional(),
      position: z.number().optional(),
      maxFuses: z.number().optional(),
    })).optional(),
    fuses: z.array(z.object({
      id: z.string().optional(),
      rowId: z.string().nullable().optional(),
      label: z.string().nullable().optional(),
      sortOrder: z.number().optional(),
      slotNumber: z.number().nullable().optional(),
      poles: z.number(),
      amperage: z.number().nullable().optional(),
      type: z.string(),
      curveType: z.string().nullable().optional(),
      manufacturer: z.string().nullable().optional(),
      model: z.string().nullable().optional(),
      isActive: z.boolean(),
      color: z.string().nullable().optional(),
      notes: z.string().nullable().optional(),
      deviceUrl: z.string().nullable().optional(),
      spdVoltageRating: z.number().nullable().optional(),
      spdSurgeCurrentRating: z.number().nullable().optional(),
      spdClass: z.string().nullable().optional(),
      cableCrossSection: z.string().nullable().optional(),
      circuitLength: z.number().nullable().optional(),
      sockets: z.array(socketSchema).optional(),
      junctionBoxes: z.array(junctionBoxSchema).optional(),
      hardwiredDevices: z.array(deviceSchema).optional(),
    })).optional(),
  })),
  rooms: z.array(z.object({
    id: z.string().optional(),
    name: z.string(),
    code: z.string().nullable().optional(),
    color: z.string(),
  })),
  unassignedDevices: z.array(deviceSchema).optional(),
});

// POST /api/import - Import data
router.post('/import', async (req, res, next) => {
  try {
    const parsed = importSchema.safeParse(req.body);
    if (!parsed.success) {
      // A problem at the top level means it's some other file, not a bad value.
      if (parsed.error.issues.some(issue => issue.path.length <= 1)) {
        throw new ApiError(400, "This isn't a FuseMapper export file.");
      }
      throw parsed.error;
    }
    const data = parsed.data;
    const result: ImportResult = {
      success: true,
      panelsImported: 0,
      fusesImported: 0,
      socketsImported: 0,
      devicesImported: 0,
      roomsImported: 0,
      errors: [],
    };

    // Old id -> new id maps, global so cross-panel sub-panel links resolve.
    const roomIdMap = new Map<string, string>();
    const fuseIdMap = new Map<string, string>();
    // Sub-panel links are resolved in a second pass, once every fuse exists.
    const subPanelLinks: { newPanelId: string; oldParentFuseId: string; feedAmperage: number | null }[] = [];

    const mapRoomId = (roomId: string | null | undefined): string | null =>
      roomId ? roomIdMap.get(roomId) ?? null : null;

    // Import rooms first
    for (const room of data.rooms) {
      try {
        const newRoom = await prisma.room.create({
          data: {
            name: room.name,
            code: room.code ?? null,
            color: room.color,
          },
        });
        if (room.id) {
          roomIdMap.set(room.id, newRoom.id);
        }
        result.roomsImported++;
      } catch (error) {
        result.errors.push(`Failed to import room "${room.name}": ${error}`);
      }
    }

    // Import panels with rows, fuses, sockets, junction boxes and devices
    for (const panel of data.panels) {
      try {
        const newPanel = await prisma.panel.create({
          data: {
            name: panel.name,
            location: panel.location,
            mainBreakerAmperage: panel.mainBreakerAmperage,
            mainBreakerType: panel.mainBreakerType,
            mainBreakerPoles: panel.mainBreakerPoles ?? undefined,
            mainBreakerCurveType: panel.mainBreakerCurveType,
            mainBreakerManufacturer: panel.mainBreakerManufacturer,
            mainBreakerModel: panel.mainBreakerModel,
            mainBreakerNotes: panel.mainBreakerNotes,
            mainBreakerDeviceUrl: panel.mainBreakerDeviceUrl,
            mainBreakerColor: panel.mainBreakerColor,
            mainBreakerIsActive: panel.mainBreakerIsActive ?? undefined,
          },
        });
        result.panelsImported++;

        if (panel.parentFuseId) {
          subPanelLinks.push({
            newPanelId: newPanel.id,
            oldParentFuseId: panel.parentFuseId,
            feedAmperage: panel.feedAmperage ?? null,
          });
        }

        // Import rows for this panel
        const rowIdMap = new Map<string, string>();
        for (const row of panel.rows ?? []) {
          try {
            const newRow = await prisma.row.create({
              data: {
                panelId: newPanel.id,
                label: row.label,
                position: row.position ?? 0,
                maxFuses: row.maxFuses ?? undefined,
              },
            });
            if (row.id) {
              rowIdMap.set(row.id, newRow.id);
            }
          } catch (error) {
            result.errors.push(`Failed to import row "${row.label ?? row.position}": ${error}`);
          }
        }

        // Import fuses
        for (const fuse of panel.fuses ?? []) {
          try {
            const newFuse = await prisma.fuse.create({
              data: {
                panelId: newPanel.id,
                rowId: fuse.rowId ? rowIdMap.get(fuse.rowId) ?? null : null,
                label: fuse.label,
                sortOrder: fuse.sortOrder ?? 0,
                slotNumber: fuse.slotNumber,
                poles: fuse.poles,
                amperage: fuse.amperage,
                type: fuse.type,
                curveType: fuse.curveType,
                manufacturer: fuse.manufacturer,
                model: fuse.model,
                isActive: fuse.isActive,
                color: fuse.color,
                notes: fuse.notes,
                deviceUrl: fuse.deviceUrl,
                spdVoltageRating: fuse.spdVoltageRating,
                spdSurgeCurrentRating: fuse.spdSurgeCurrentRating,
                spdClass: fuse.spdClass,
                cableCrossSection: fuse.cableCrossSection,
                circuitLength: fuse.circuitLength,
              },
            });
            result.fusesImported++;
            if (fuse.id) {
              fuseIdMap.set(fuse.id, newFuse.id);
            }

            // Sockets directly on the fuse
            for (const socket of fuse.sockets ?? []) {
              try {
                const newSocket = await prisma.socket.create({
                  data: {
                    fuseId: newFuse.id,
                    label: socket.label,
                    sortOrder: socket.sortOrder ?? 0,
                    roomId: mapRoomId(socket.roomId),
                    notes: socket.notes,
                  },
                });
                result.socketsImported++;

                for (const device of socket.devices ?? []) {
                  try {
                    await prisma.device.create({
                      data: {
                        socketId: newSocket.id,
                        name: device.name,
                        icon: device.icon,
                        category: device.category,
                        roomId: mapRoomId(device.roomId),
                        estimatedWattage: device.estimatedWattage,
                        isHardwired: device.isHardwired ?? false,
                        notes: device.notes,
                        sortOrder: device.sortOrder ?? 0,
                      },
                    });
                    result.devicesImported++;
                  } catch (error) {
                    result.errors.push(`Failed to import device "${device.name}": ${error}`);
                  }
                }
              } catch (error) {
                result.errors.push(`Failed to import socket "${socket.label}": ${error}`);
              }
            }

            // Junction boxes on the fuse (with their sockets and direct devices)
            for (const jb of fuse.junctionBoxes ?? []) {
              try {
                const newJb = await prisma.junctionBox.create({
                  data: {
                    fuseId: newFuse.id,
                    label: jb.label,
                    sortOrder: jb.sortOrder ?? 0,
                    roomId: mapRoomId(jb.roomId),
                    notes: jb.notes,
                  },
                });

                for (const socket of jb.sockets ?? []) {
                  try {
                    const newSocket = await prisma.socket.create({
                      data: {
                        junctionBoxId: newJb.id,
                        label: socket.label,
                        sortOrder: socket.sortOrder ?? 0,
                        roomId: mapRoomId(socket.roomId),
                        notes: socket.notes,
                      },
                    });
                    result.socketsImported++;

                    for (const device of socket.devices ?? []) {
                      try {
                        await prisma.device.create({
                          data: {
                            socketId: newSocket.id,
                            name: device.name,
                            icon: device.icon,
                            category: device.category,
                            roomId: mapRoomId(device.roomId),
                            estimatedWattage: device.estimatedWattage,
                            isHardwired: device.isHardwired ?? false,
                            notes: device.notes,
                            sortOrder: device.sortOrder ?? 0,
                          },
                        });
                        result.devicesImported++;
                      } catch (error) {
                        result.errors.push(`Failed to import device "${device.name}": ${error}`);
                      }
                    }
                  } catch (error) {
                    result.errors.push(`Failed to import socket "${socket.label}": ${error}`);
                  }
                }

                // Devices wired directly into the junction box
                for (const device of jb.devices ?? []) {
                  try {
                    await prisma.device.create({
                      data: {
                        junctionBoxId: newJb.id,
                        name: device.name,
                        icon: device.icon,
                        category: device.category,
                        roomId: mapRoomId(device.roomId),
                        estimatedWattage: device.estimatedWattage,
                        isHardwired: device.isHardwired ?? false,
                        notes: device.notes,
                        sortOrder: device.sortOrder ?? 0,
                      },
                    });
                    result.devicesImported++;
                  } catch (error) {
                    result.errors.push(`Failed to import device "${device.name}": ${error}`);
                  }
                }
              } catch (error) {
                result.errors.push(`Failed to import junction box "${jb.label}": ${error}`);
              }
            }

            // Hardwired devices on the fuse
            for (const device of fuse.hardwiredDevices ?? []) {
              try {
                await prisma.device.create({
                  data: {
                    fuseId: newFuse.id,
                    name: device.name,
                    icon: device.icon,
                    category: device.category,
                    roomId: mapRoomId(device.roomId),
                    estimatedWattage: device.estimatedWattage,
                    isHardwired: device.isHardwired ?? true,
                    notes: device.notes,
                    sortOrder: device.sortOrder ?? 0,
                  },
                });
                result.devicesImported++;
              } catch (error) {
                result.errors.push(`Failed to import device "${device.name}": ${error}`);
              }
            }
          } catch (error) {
            result.errors.push(`Failed to import fuse "${fuse.label}": ${error}`);
          }
        }
      } catch (error) {
        result.errors.push(`Failed to import panel "${panel.name}": ${error}`);
      }
    }

    // Second pass: wire sub-panels to their parent fuse now that all fuses exist.
    for (const link of subPanelLinks) {
      const newParentFuseId = fuseIdMap.get(link.oldParentFuseId);
      if (!newParentFuseId) {
        result.errors.push(`Failed to link sub-panel: parent fuse ${link.oldParentFuseId} not found`);
        continue;
      }
      try {
        await prisma.panel.update({
          where: { id: link.newPanelId },
          data: { parentFuseId: newParentFuseId, feedAmperage: link.feedAmperage },
        });
      } catch (error) {
        result.errors.push(`Failed to link sub-panel: ${error}`);
      }
    }

    // Import unassigned devices
    for (const device of data.unassignedDevices ?? []) {
      try {
        await prisma.device.create({
          data: {
            socketId: null,
            name: device.name,
            icon: device.icon,
            category: device.category,
            roomId: mapRoomId(device.roomId),
            estimatedWattage: device.estimatedWattage,
            isHardwired: device.isHardwired ?? false,
            notes: device.notes,
            sortOrder: device.sortOrder ?? 0,
          },
        });
        result.devicesImported++;
      } catch (error) {
        result.errors.push(`Failed to import device "${device.name}": ${error}`);
      }
    }

    result.success = result.errors.length === 0;
    res.json({ data: result, success: true });
  } catch (error) {
    next(error);
  }
});

export default router;
