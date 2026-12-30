import crypto from 'node:crypto';
import { Router } from 'express';
import {
  CreateDiagnosticOrderSchema,
  CreateReferralSchema,
  UpdateDiagnosticOrderSchema,
  UpdateReferralSchema,
} from '@caresync/shared';
import { prisma } from '../db/client.js';
import { serializeDiagnosticOrder, serializeReferral } from '../lib/serializers.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { broadcastEvent } from '../services/sse.js';

export const ordersRouter = Router();
ordersRouter.use(requireAuth);

// --- Diagnostic Orders (Labs & Imaging) ---
ordersRouter.get('/orders', requireRole('PHYSICIAN', 'NURSE'), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined;
    const rows = await prisma.diagnosticOrder.findMany({
      where: status ? { status } : undefined,
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ orders: rows.map(serializeDiagnosticOrder) });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/orders', requireRole('PHYSICIAN'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateDiagnosticOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid diagnostic order payload.', details: parsed.error.flatten() });
      return;
    }

    const patient = await prisma.patient.findUnique({ where: { id: parsed.data.patientId } });
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const count = await prisma.diagnosticOrder.count();
    const order = await prisma.diagnosticOrder.create({
      data: {
        id: `ord-${crypto.randomUUID()}`,
        orderNumber: `ORD-2026-${3005 + count}`,
        patientId: patient.id,
        orderedById: req.user!.id,
        orderedByName: req.user!.fullName,
        kind: parsed.data.kind,
        orderCode: parsed.data.orderCode.toUpperCase(),
        orderName: parsed.data.orderName,
        priority: parsed.data.priority,
        status: 'ORDERED',
        notes: parsed.data.notes ?? '',
        facilityId: req.user!.facilityId,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'ORDER_CREATED',
      entityType: 'ORDER',
      entityId: order.id,
      summary: `Placed ${order.priority} ${order.kind} order ${order.orderName} for ${patient.mrn}.`,
    });

    broadcastEvent('vital.recorded', `New ${order.kind.toLowerCase()} order ${order.orderNumber} placed.`, {
      facilityId: req.user!.facilityId,
      entityId: order.id,
    });

    res.status(201).json({ order: serializeDiagnosticOrder(order) });
  } catch (err) {
    next(err);
  }
});

ordersRouter.patch('/orders/:id/status', requireRole('PHYSICIAN', 'NURSE'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateDiagnosticOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order update payload.' });
      return;
    }

    const existing = await prisma.diagnosticOrder.findUnique({
      where: { id: String(req.params.id) },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });
    if (!existing) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const updated = await prisma.diagnosticOrder.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        resultSummary: parsed.data.resultSummary ?? existing.resultSummary,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'ORDER_UPDATED',
      entityType: 'ORDER',
      entityId: updated.id,
      summary: `Marked order ${updated.orderNumber} as ${updated.status} for ${existing.patient.mrn}.`,
    });

    res.json({ order: serializeDiagnosticOrder(updated) });
  } catch (err) {
    next(err);
  }
});

// --- Specialist Referrals & Care Transitions ---
ordersRouter.get('/referrals', requireRole('PHYSICIAN', 'NURSE', 'MEDICAL_VA'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const isMva = req.user!.role === 'MEDICAL_VA';
    const rows = await prisma.referral.findMany({
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({
      referrals: rows.map((r) => {
        const serialized = serializeReferral(r);
        // Redact clinical summary text for non-licensed care-coordination staff
        return isMva ? { ...serialized, clinicalSummary: '' } : serialized;
      }),
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/referrals', requireRole('PHYSICIAN'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = CreateReferralSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid referral payload.', details: parsed.error.flatten() });
      return;
    }

    const patient = await prisma.patient.findUnique({ where: { id: parsed.data.patientId } });
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const count = await prisma.referral.count();
    const referral = await prisma.referral.create({
      data: {
        id: `ref-${crypto.randomUUID()}`,
        referralNumber: `REF-2026-${104 + count}`,
        patientId: patient.id,
        specialty: parsed.data.specialty,
        referredByName: req.user!.fullName,
        referredToName: parsed.data.referredToName,
        priority: parsed.data.priority,
        status: 'PENDING',
        reason: parsed.data.reason,
        clinicalSummary: parsed.data.clinicalSummary,
        facilityId: req.user!.facilityId,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'REFERRAL_CREATED',
      entityType: 'REFERRAL',
      entityId: referral.id,
      summary: `Created ${referral.specialty} referral ${referral.referralNumber} for ${patient.mrn}.`,
    });

    res.status(201).json({ referral: serializeReferral(referral) });
  } catch (err) {
    next(err);
  }
});

ordersRouter.patch('/referrals/:id/status', requireRole('PHYSICIAN', 'NURSE', 'MEDICAL_VA'), async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = UpdateReferralSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid referral update payload.' });
      return;
    }

    const existing = await prisma.referral.findUnique({
      where: { id: String(req.params.id) },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });
    if (!existing) {
      res.status(404).json({ error: 'Referral not found.' });
      return;
    }

    const updated = await prisma.referral.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        appointmentDate: parsed.data.appointmentDate ?? existing.appointmentDate,
      },
      include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'REFERRAL_UPDATED',
      entityType: 'REFERRAL',
      entityId: updated.id,
      summary: `Updated referral ${updated.referralNumber} to ${updated.status}.`,
    });

    const serialized = serializeReferral(updated);
    res.json({
      referral: req.user!.role === 'MEDICAL_VA' ? { ...serialized, clinicalSummary: '' } : serialized,
    });
  } catch (err) {
    next(err);
  }
});

