import { Router } from 'express';
import { prisma } from '../db/client.js';
import { serializeAuditLog } from '../lib/serializers.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const auditRouter = Router();
auditRouter.use(requireAuth);

auditRouter.get('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const action = typeof req.query.action === 'string' && req.query.action !== 'ALL' ? req.query.action : undefined;
    const role = typeof req.query.role === 'string' && req.query.role !== 'ALL' ? req.query.role : undefined;

    const logs = await prisma.auditLog.findMany({
      where: {
        ...(action ? { action } : {}),
        ...(role ? { actorRole: role } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    res.json({ logs: logs.map(serializeAuditLog) });
  } catch (err) {
    next(err);
  }
});

