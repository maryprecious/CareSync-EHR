import { Router } from 'express';
import { UpdateStaffProfileSchema } from '@caresync/shared';
import { prisma } from '../db/client.js';
import { serializeStaffProfile } from '../lib/serializers.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';

export const staffRouter = Router();
staffRouter.use(requireAuth);

staffRouter.get('/', requireRole('ADMIN', 'PHYSICIAN', 'NURSE', 'MEDICAL_VA'), async (_req, res, next) => {
  try {
    const rows = await prisma.staffProfile.findMany({
      include: { facility: true },
      orderBy: { fullName: 'asc' },
    });
    res.json({ staff: rows.map(serializeStaffProfile) });
  } catch (err) {
    next(err);
  }
});

staffRouter.patch('/:id', requireRole('ADMIN'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateStaffProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid staff update payload.', details: parsed.error.flatten() });
      return;
    }

    const existing = await prisma.staffProfile.findUnique({ where: { id: String(req.params.id) } });
    if (!existing) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }

    const updated = await prisma.staffProfile.update({
      where: { id: existing.id },
      data: {
        availability: parsed.data.availability ?? existing.availability,
        shiftHours: parsed.data.shiftHours ?? existing.shiftHours,
        department: parsed.data.department ?? existing.department,
        activePatients: parsed.data.activePatients ?? existing.activePatients,
        capacity: parsed.data.capacity ?? existing.capacity,
      },
      include: { facility: true },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'STAFF_UPDATED',
      entityType: 'STAFF',
      entityId: updated.id,
      summary: `Updated shift/status for ${updated.fullName} (${updated.availability}).`,
    });

    res.json({ member: serializeStaffProfile(updated) });
  } catch (err) {
    next(err);
  }
});

