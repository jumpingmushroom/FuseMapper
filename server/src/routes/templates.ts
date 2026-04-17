import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db.js';
import { ApiError } from '../middleware/error-handler.js';
import { ALL_TEMPLATES, expandTemplate } from '@fusemapper/shared';

const router = Router();

const bodySchema = z.object({
  templateId: z.string(),
  name: z.string().min(1),
  location: z.string().optional(),
  parentFuseId: z.string().optional(),
});

// POST /api/panels/from-template
router.post('/', async (req, res, next) => {
  try {
    const { templateId, name, location, parentFuseId } = bodySchema.parse(req.body);

    const template = ALL_TEMPLATES.find((t) => t.id === templateId);
    if (!template) {
      throw new ApiError(404, `Template '${templateId}' not found`);
    }

    const exp = expandTemplate(template);

    const panel = await prisma.$transaction(async (tx) => {
      const created = await tx.panel.create({
        data: {
          name,
          location,
          mainBreakerAmperage: exp.mainBreakerAmperage ?? undefined,
          mainBreakerPoles: exp.mainBreakerPoles,
          parentFuseId: parentFuseId ?? undefined,
        },
      });

      // Create rows and build position → id map
      const rowIdByPosition = new Map<number, string>();
      for (const r of exp.rows) {
        const row = await tx.row.create({
          data: {
            panelId: created.id,
            position: r.position,
            label: r.label ?? undefined,
            maxFuses: r.maxFuses,
          },
        });
        rowIdByPosition.set(r.position, row.id);
      }

      // Create fuses
      for (const f of exp.fuses) {
        const rowId = rowIdByPosition.get(f.rowPosition);
        await tx.fuse.create({
          data: {
            panelId: created.id,
            rowId: rowId ?? undefined,
            slotNumber: f.slotNumber,
            poles: f.poles,
            amperage: f.amperage,
            type: f.type,
            curveType: f.curveType ?? undefined,
            label: f.label,
          },
        });
      }

      return created.id;
    });

    const result = await prisma.panel.findUnique({
      where: { id: panel },
      include: {
        rows: { include: { fuses: true }, orderBy: { position: 'asc' } },
        fuses: true,
      },
    });

    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

export default router;
