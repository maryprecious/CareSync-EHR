import crypto from 'node:crypto';
import { Router } from 'express';
import {
  checkPrescriptionSafety,
  CreatePrescriptionSchema,
  findFormularyDrug,
  SafetyCheckSchema,
  VerifyPrescriptionSchema,
} from '@caresync/shared';
import { prisma } from '../db/client.js';
import { serializeAllergy, serializePrescription } from '../lib/serializers.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { broadcastEvent } from '../services/sse.js';

export const pharmacyRouter = Router();
pharmacyRouter.use(requireAuth);

pharmacyRouter.post('/prescriptions/safety-check', async (req, res, next) => {
  try {
    const parsed = SafetyCheckSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid safety check request.' });
      return;
    }

    const patient = await prisma.patient.findUnique({
      where: { id: parsed.data.patientId },
      include: {
        allergies: true,
        prescriptions: { where: { status: { not: 'HELD' } } },
      },
    });

    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const alerts = checkPrescriptionSafety(
      parsed.data.drugName,
      patient.prescriptions,
      patient.allergies.map(serializeAllergy),
    );
    const formulary = findFormularyDrug(parsed.data.drugName);

    res.json({
      alerts,
      genericOpportunity: formulary?.genericAlternative
        ? {
            genericAlternative: formulary.genericAlternative,
            estimatedSavingsPct: formulary.estimatedSavingsPct,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.post(
  '/prescriptions',
  requireRole('PHYSICIAN'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = CreatePrescriptionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid prescription payload.', details: parsed.error.flatten() });
        return;
      }

      const patient = await prisma.patient.findUnique({
        where: { id: parsed.data.patientId },
        include: {
          allergies: true,
          prescriptions: { where: { status: { not: 'HELD' } } },
        },
      });
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      const alerts = checkPrescriptionSafety(
        parsed.data.drugName,
        patient.prescriptions,
        patient.allergies.map(serializeAllergy),
      );

      const hasSevere = alerts.some((a) => a.severity === 'SEVERE');
      if (hasSevere && (!parsed.data.overrideReason || parsed.data.overrideReason.trim().length < 8)) {
        res.status(422).json({
          error: 'Severe allergy or drug interaction detected. Provide a clinical override rationale (at least 8 characters) to proceed.',
          alerts,
        });
        return;
      }

      const rxCount = await prisma.prescription.count();
      const formulary = findFormularyDrug(parsed.data.drugName);
      const status = alerts.length > 0 ? 'FLAGGED_INTERACTION' : 'PENDING_VERIFICATION';
      const targetFacilityId = parsed.data.targetFacilityId ?? 'fac-harbor';

      const rx = await prisma.prescription.create({
        data: {
          id: `rx-${crypto.randomUUID()}`,
          rxNumber: `RX-2026-${4107 + rxCount}`,
          patientId: patient.id,
          prescriberId: req.user!.id,
          prescriberName: req.user!.fullName,
          drugCode: parsed.data.drugCode ?? formulary?.code ?? `RX-${parsed.data.drugName.slice(0, 3).toUpperCase()}`,
          drugName: parsed.data.drugName,
          genericName: parsed.data.genericName,
          dosage: parsed.data.dosage,
          route: parsed.data.route,
          frequency: parsed.data.frequency,
          durationDays: parsed.data.durationDays,
          quantity: parsed.data.quantity,
          refills: parsed.data.refills,
          instructions: parsed.data.instructions,
          status,
          alertsJson: JSON.stringify(alerts),
          overrideReason: parsed.data.overrideReason?.trim() || null,
          facilityId: targetFacilityId,
        },
        include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      });

      await recordAuditLog({
        actor: req.user!,
        action: hasSevere ? 'RX_ORDERED_WITH_OVERRIDE' : 'RX_ORDERED',
        entityType: 'PRESCRIPTION',
        entityId: rx.id,
        summary: `Prescribed ${rx.drugName} ${rx.dosage} ${rx.route} ${rx.frequency} for ${patient.mrn} (${status}).`,
        facilityId: targetFacilityId,
      });

      broadcastEvent(
        'rx.created',
        `New e-Rx ${rx.rxNumber} (${rx.drugName}) routed to Pharmacy Queue.`,
        { facilityId: targetFacilityId, entityId: rx.id },
      );

      res.status(201).json({ prescription: serializePrescription(rx) });
    } catch (err) {
      next(err);
    }
  },
);

pharmacyRouter.get('/pharmacy/queue', requireRole('PHYSICIAN', 'PHARMACIST'), async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined;
    const facilityId = typeof req.query.facilityId === 'string' && req.query.facilityId !== 'ALL' ? req.query.facilityId : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const orders = await prisma.prescription.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(facilityId ? { facilityId } : {}),
      },
      include: {
        patient: {
          include: { allergies: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const filtered = q
      ? orders.filter((o) =>
          `${o.rxNumber} ${o.drugName} ${o.genericName} ${o.patient.firstName} ${o.patient.lastName} ${o.patient.mrn}`
            .toLowerCase()
            .includes(q),
        )
      : orders;

    res.json({
      orders: filtered.map((o) => ({
        ...serializePrescription(o),
        patientAllergies: o.patient.allergies.map(serializeAllergy),
      })),
    });
  } catch (err) {
    next(err);
  }
});

pharmacyRouter.patch(
  '/pharmacy/orders/:id/verify',
  requireRole('PHARMACIST'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = VerifyPrescriptionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid verification payload.', details: parsed.error.flatten() });
        return;
      }

      const existing = await prisma.prescription.findUnique({
        where: { id: String(req.params.id) },
        include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      });

      if (!existing) {
        res.status(404).json({ error: 'Prescription order not found.' });
        return;
      }

      const now = new Date();
      let nextStatus = existing.status;
      let substitutedDrug = existing.substitutedDrug;
      let verifiedByName = existing.verifiedByName;
      let verifiedAt = existing.verifiedAt;
      let dispensedAt = existing.dispensedAt;
      let counsellingConfirmed = existing.counsellingConfirmed;

      if (parsed.data.action === 'VERIFY') {
        nextStatus = 'VERIFIED';
        verifiedByName = req.user!.fullName;
        verifiedAt = now;
      } else if (parsed.data.action === 'SUBSTITUTE_GENERIC') {
        if (!parsed.data.substitutedDrug?.trim()) {
          res.status(400).json({ error: 'Specify the generic drug substitution name.' });
          return;
        }
        substitutedDrug = parsed.data.substitutedDrug.trim();
        nextStatus = 'VERIFIED';
        verifiedByName = req.user!.fullName;
        verifiedAt = now;
      } else if (parsed.data.action === 'DISPENSE') {
        nextStatus = 'DISPENSED';
        verifiedByName = existing.verifiedByName ?? req.user!.fullName;
        verifiedAt = existing.verifiedAt ?? now;
        dispensedAt = now;
        counsellingConfirmed = parsed.data.counsellingConfirmed ?? true;
      } else if (parsed.data.action === 'HOLD') {
        nextStatus = 'HELD';
      }

      const updated = await prisma.prescription.update({
        where: { id: existing.id },
        data: {
          status: nextStatus,
          substitutedDrug,
          pharmacistNote: parsed.data.pharmacistNote?.trim() || existing.pharmacistNote,
          verifiedByName,
          verifiedAt,
          dispensedAt,
          counsellingConfirmed,
          version: { increment: 1 },
        },
        include: { patient: { select: { firstName: true, lastName: true, mrn: true } } },
      });

      await recordAuditLog({
        actor: req.user!,
        action: `RX_${parsed.data.action}`,
        entityType: 'PRESCRIPTION',
        entityId: updated.id,
        summary: `${parsed.data.action} on ${updated.rxNumber} (${updated.substitutedDrug ?? updated.drugName}) for ${existing.patient.mrn}.`,
        facilityId: updated.facilityId,
      });

      broadcastEvent(
        'rx.updated',
        `Pharmacy order ${updated.rxNumber} marked ${updated.status.replace('_', ' ').toLowerCase()}.`,
        { facilityId: updated.facilityId, entityId: updated.id },
      );

      res.json({ order: serializePrescription(updated) });
    } catch (err) {
      next(err);
    }
  },
);

