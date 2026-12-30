import crypto from 'node:crypto';
import { Router } from 'express';
import { CreatePatientMessageSchema, UpdateMessageStatusSchema } from '@caresync/shared';
import { prisma } from '../db/client.js';
import { serializePatientMessage } from '../lib/serializers.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';

export const messagesRouter = Router();
messagesRouter.use(requireAuth);
messagesRouter.use(requireRole('PHYSICIAN', 'NURSE', 'PHARMACIST', 'MEDICAL_VA'));

messagesRouter.get('/', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined;
    const category = typeof req.query.category === 'string' && req.query.category !== 'ALL' ? req.query.category : undefined;
    const rows = await prisma.patientMessage.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(category ? { category } : {}),
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ messages: rows.map(serializePatientMessage) });
  } catch (err) {
    next(err);
  }
});

messagesRouter.post('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreatePatientMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid message payload.', details: parsed.error.flatten() });
      return;
    }

    const patient = await prisma.patient.findUnique({ where: { id: parsed.data.patientId } });
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const msg = await prisma.patientMessage.create({
      data: {
        id: `msg-${crypto.randomUUID()}`,
        patientId: patient.id,
        category: parsed.data.category,
        subject: parsed.data.subject,
        body: parsed.data.body,
        senderName: req.user!.fullName,
        senderType: 'STAFF',
        status: 'OPEN',
        facilityId: req.user!.facilityId,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'MESSAGE_SENT',
      entityType: 'MESSAGE',
      entityId: msg.id,
      summary: `Sent ${msg.category} message to ${patient.mrn}: ${msg.subject}.`,
    });

    res.status(201).json({ message: serializePatientMessage(msg) });
  } catch (err) {
    next(err);
  }
});

messagesRouter.patch('/:id/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateMessageStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid message update payload.' });
      return;
    }

    const existing = await prisma.patientMessage.findUnique({
      where: { id: String(req.params.id) },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });
    if (!existing) {
      res.status(404).json({ error: 'Message thread not found.' });
      return;
    }

    const updated = await prisma.patientMessage.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        replyBody: parsed.data.replyBody?.trim() || existing.replyBody,
        repliedByName: parsed.data.replyBody?.trim() ? req.user!.fullName : existing.repliedByName,
        repliedAt: parsed.data.replyBody?.trim() ? new Date() : existing.repliedAt,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    res.json({ message: serializePatientMessage(updated) });
  } catch (err) {
    next(err);
  }
});

