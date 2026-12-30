import crypto from 'node:crypto';
import { Router } from 'express';
import {
  ResolveConflictSchema,
  SyncPushRequestSchema,
  type SyncPushResultItem,
} from '@caresync/shared';
import { prisma } from '../db/client.js';
import {
  serializeAuditLog,
  serializeConflict,
  serializeFacility,
  serializePatientSummary,
} from '../lib/serializers.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { broadcastEvent } from '../services/sse.js';

export const syncRouter = Router();
syncRouter.use(requireAuth);

syncRouter.get('/status', async (req: AuthenticatedRequest, res, next) => {
  try {
    const isAdmin = req.user!.role === 'ADMIN';
    const [facilities, openConflictsCount, recentLogs] = await Promise.all([
      prisma.facility.findMany({ orderBy: { name: 'asc' } }),
      prisma.syncConflict.count({ where: { status: 'OPEN' } }),
      isAdmin ? prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }) : Promise.resolve([]),
    ]);

    const conflictCounts = await prisma.syncConflict.groupBy({
      by: ['facilityId'],
      where: { status: 'OPEN' },
      _count: { id: true },
    });
    const countMap = new Map(conflictCounts.map((c) => [c.facilityId, c._count.id]));

    res.json({
      facilities: facilities.map((f) => serializeFacility(f, countMap.get(f.id) ?? 0)),
      openConflictsCount,
      lastServerSyncAt: new Date().toISOString(),
      recentEvents: recentLogs.map(serializeAuditLog),
    });
  } catch (err) {
    next(err);
  }
});

syncRouter.get('/pull', async (_req, res, next) => {
  try {
    const [patients, conflicts] = await Promise.all([
      prisma.patient.findMany({
        include: {
          primaryFacility: true,
          allergies: true,
          vitals: true,
          labs: true,
          encounters: true,
          prescriptions: true,
        },
      }),
      prisma.syncConflict.findMany({
        include: { facility: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      serverTimestamp: new Date().toISOString(),
      patients: patients.map(serializePatientSummary),
      conflicts: conflicts.map(serializeConflict),
    });
  } catch (err) {
    next(err);
  }
});

syncRouter.post('/push', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = SyncPushRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid sync batch payload.', details: parsed.error.flatten() });
      return;
    }

    const results: SyncPushResultItem[] = [];

    for (const mut of parsed.data.mutations) {
      const seen = await prisma.processedMutation.findUnique({
        where: { clientMutationId: mut.clientMutationId },
      });
      if (seen) {
        results.push({
          clientMutationId: mut.clientMutationId,
          status: 'DUPLICATE',
          message: 'Mutation already processed.',
        });
        continue;
      }

      if (mut.entityType === 'VITAL' && mut.action === 'CREATE' && mut.patientId) {
        const p = mut.payload;
        const vital = await prisma.vitalSign.create({
          data: {
            id: `vit-${crypto.randomUUID()}`,
            patientId: mut.patientId,
            systolicBp: Number(p.systolicBp ?? 120),
            diastolicBp: Number(p.diastolicBp ?? 80),
            heartRate: Number(p.heartRate ?? 74),
            respiratoryRate: Number(p.respiratoryRate ?? 16),
            temperatureC: Number(p.temperatureC ?? 36.7),
            spo2: Number(p.spo2 ?? 98),
            weightKg: Number(p.weightKg ?? 70),
            recordedAt: new Date(mut.queuedAt),
            recordedBy: req.user!.fullName,
            facilityId: mut.facilityId,
          },
        });
        await prisma.processedMutation.create({
          data: { clientMutationId: mut.clientMutationId, status: 'APPLIED', responseJson: JSON.stringify({ id: vital.id }) },
        });
        results.push({
          clientMutationId: mut.clientMutationId,
          status: 'APPLIED',
          serverVersion: vital.version,
          message: 'Queued vitals synced to central record.',
        });
        continue;
      }

      if (mut.entityType === 'ALLERGY' && mut.action === 'CREATE' && mut.patientId) {
        const p = mut.payload;
        const allergy = await prisma.allergy.create({
          data: {
            id: `alg-${crypto.randomUUID()}`,
            patientId: mut.patientId,
            substance: String(p.substance ?? 'Unknown'),
            substanceClass: String(p.substanceClass ?? 'Other'),
            severity: String(p.severity ?? 'MODERATE'),
            reaction: String(p.reaction ?? 'Documented offline'),
            facilityId: mut.facilityId,
          },
        });
        await prisma.processedMutation.create({
          data: { clientMutationId: mut.clientMutationId, status: 'APPLIED', responseJson: JSON.stringify({ id: allergy.id }) },
        });
        results.push({
          clientMutationId: mut.clientMutationId,
          status: 'APPLIED',
          serverVersion: allergy.version,
          message: 'Queued allergy synced to central record.',
        });
        continue;
      }

      if (mut.entityType === 'PATIENT' && mut.action === 'UPDATE') {
        const existing = await prisma.patient.findUnique({ where: { id: mut.entityId } });
        if (!existing) {
          results.push({ clientMutationId: mut.clientMutationId, status: 'ERROR', message: 'Patient not found.' });
          continue;
        }

        const editableFields = ['phone', 'address', 'emergencyContact', 'primaryDiagnosis'] as const;
        if (mut.baseVersion < existing.version) {
          const localPayload: Record<string, string | number | boolean | null> = {};
          const serverPayload: Record<string, string | number | boolean | null> = {};
          const conflictingFields: string[] = [];

          for (const field of editableFields) {
            const incoming = mut.payload[field];
            const serverVal = existing[field];
            localPayload[field] = incoming !== undefined ? String(incoming) : serverVal;
            serverPayload[field] = serverVal;
            if (incoming !== undefined && String(incoming) !== serverVal) {
              conflictingFields.push(field);
            }
          }

          if (conflictingFields.length > 0) {
            const conflict = await prisma.syncConflict.create({
              data: {
                id: `cnf-${crypto.randomUUID()}`,
                entityType: 'PATIENT',
                entityId: existing.id,
                entityLabel: 'Patient Demographics & Contact',
                patientName: `${existing.lastName}, ${existing.firstName}`,
                patientMrn: existing.mrn,
                facilityId: mut.facilityId,
                localVersion: mut.baseVersion,
                serverVersion: existing.version,
                localPayloadJson: JSON.stringify(localPayload),
                serverPayloadJson: JSON.stringify(serverPayload),
                conflictingFieldsJson: JSON.stringify(conflictingFields),
                status: 'OPEN',
              },
            });
            await prisma.processedMutation.create({
              data: { clientMutationId: mut.clientMutationId, status: 'CONFLICT', responseJson: JSON.stringify({ conflictId: conflict.id }) },
            });
            await recordAuditLog({
              actor: req.user!,
              action: 'SYNC_CONFLICT_DETECTED',
              entityType: 'SYNC_CONFLICT',
              entityId: conflict.id,
              summary: `Conflict detected for ${existing.mrn} on field(s): ${conflictingFields.join(', ')}.`,
              facilityId: mut.facilityId,
            });
            broadcastEvent('sync.conflict', `Sync conflict detected for ${existing.lastName}, ${existing.firstName}.`, {
              facilityId: mut.facilityId,
              entityId: conflict.id,
            });
            results.push({
              clientMutationId: mut.clientMutationId,
              status: 'CONFLICT',
              serverVersion: existing.version,
              conflictId: conflict.id,
              message: `Version mismatch detected on ${conflictingFields.join(', ')}.`,
            });
            continue;
          }
        }

        const updated = await prisma.patient.update({
          where: { id: existing.id },
          data: {
            phone: mut.payload.phone !== undefined ? String(mut.payload.phone) : existing.phone,
            address: mut.payload.address !== undefined ? String(mut.payload.address) : existing.address,
            emergencyContact:
              mut.payload.emergencyContact !== undefined
                ? String(mut.payload.emergencyContact)
                : existing.emergencyContact,
            primaryDiagnosis:
              mut.payload.primaryDiagnosis !== undefined
                ? String(mut.payload.primaryDiagnosis)
                : existing.primaryDiagnosis,
            version: { increment: 1 },
          },
        });
        await prisma.processedMutation.create({
          data: { clientMutationId: mut.clientMutationId, status: 'APPLIED', responseJson: JSON.stringify({ id: updated.id }) },
        });
        results.push({
          clientMutationId: mut.clientMutationId,
          status: 'APPLIED',
          serverVersion: updated.version,
          message: 'Patient update merged.',
        });
        continue;
      }

      if (mut.entityType === 'PRESCRIPTION' && mut.action === 'UPDATE') {
        const existing = await prisma.prescription.findUnique({
          where: { id: mut.entityId },
          include: { patient: true },
        });
        if (!existing) {
          results.push({ clientMutationId: mut.clientMutationId, status: 'ERROR', message: 'Prescription not found.' });
          continue;
        }
        if (mut.baseVersion < existing.version) {
          const conflictingFields: string[] = [];
          const localPayload: Record<string, string | number | boolean | null> = {
            dosage: mut.payload.dosage !== undefined ? String(mut.payload.dosage) : existing.dosage,
            frequency: mut.payload.frequency !== undefined ? String(mut.payload.frequency) : existing.frequency,
            quantity: mut.payload.quantity !== undefined ? Number(mut.payload.quantity) : existing.quantity,
            instructions:
              mut.payload.instructions !== undefined ? String(mut.payload.instructions) : existing.instructions,
          };
          const serverPayload: Record<string, string | number | boolean | null> = {
            dosage: existing.dosage,
            frequency: existing.frequency,
            quantity: existing.quantity,
            instructions: existing.instructions,
          };
          for (const key of Object.keys(localPayload)) {
            if (String(localPayload[key]) !== String(serverPayload[key])) conflictingFields.push(key);
          }
          if (conflictingFields.length > 0) {
            const conflict = await prisma.syncConflict.create({
              data: {
                id: `cnf-${crypto.randomUUID()}`,
                entityType: 'PRESCRIPTION',
                entityId: existing.id,
                entityLabel: `${existing.drugName} (${existing.rxNumber})`,
                patientName: `${existing.patient.lastName}, ${existing.patient.firstName}`,
                patientMrn: existing.patient.mrn,
                facilityId: mut.facilityId,
                localVersion: mut.baseVersion,
                serverVersion: existing.version,
                localPayloadJson: JSON.stringify(localPayload),
                serverPayloadJson: JSON.stringify(serverPayload),
                conflictingFieldsJson: JSON.stringify(conflictingFields),
                status: 'OPEN',
              },
            });
            await prisma.processedMutation.create({
              data: { clientMutationId: mut.clientMutationId, status: 'CONFLICT', responseJson: JSON.stringify({ conflictId: conflict.id }) },
            });
            broadcastEvent('sync.conflict', `Prescription sync conflict on ${existing.rxNumber}.`, {
              facilityId: mut.facilityId,
              entityId: conflict.id,
            });
            results.push({
              clientMutationId: mut.clientMutationId,
              status: 'CONFLICT',
              serverVersion: existing.version,
              conflictId: conflict.id,
              message: `Conflict detected on ${conflictingFields.join(', ')}.`,
            });
            continue;
          }
        }
      }

      results.push({
        clientMutationId: mut.clientMutationId,
        status: 'APPLIED',
        message: 'Queued change acknowledged.',
      });
    }

    const appliedCount = results.filter((r) => r.status === 'APPLIED').length;
    if (appliedCount > 0) {
      await prisma.facility.update({
        where: { id: req.user!.facilityId },
        data: { lastSyncedAt: new Date(), syncStatus: 'ONLINE' },
      });
      await recordAuditLog({
        actor: req.user!,
        action: 'SYNC_BATCH_APPLIED',
        entityType: 'SYNC',
        entityId: req.user!.facilityId,
        summary: `Applied ${appliedCount} queued offline change(s) during facility sync.`,
      });
      broadcastEvent('sync.completed', `Synced ${appliedCount} offline change(s) successfully.`, {
        facilityId: req.user!.facilityId,
      });
    }

    res.json({ results });
  } catch (err) {
    next(err);
  }
});

syncRouter.get('/conflicts', async (_req, res, next) => {
  try {
    const conflicts = await prisma.syncConflict.findMany({
      include: { facility: true },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
    res.json({ conflicts: conflicts.map(serializeConflict) });
  } catch (err) {
    next(err);
  }
});

syncRouter.post('/conflicts/:id/resolve', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsed = ResolveConflictSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid resolution choices.' });
      return;
    }

    const conflict = await prisma.syncConflict.findUnique({
      where: { id: String(req.params.id) },
      include: { facility: true },
    });

    if (!conflict) {
      res.status(404).json({ error: 'Conflict record not found.' });
      return;
    }
    if (conflict.status === 'RESOLVED') {
      res.status(409).json({ error: 'Conflict has already been resolved.' });
      return;
    }

    const localPayload = JSON.parse(conflict.localPayloadJson) as Record<string, string | number | boolean | null>;
    const serverPayload = JSON.parse(conflict.serverPayloadJson) as Record<string, string | number | boolean | null>;
    const conflictingFields = JSON.parse(conflict.conflictingFieldsJson) as string[];

    const merged: Record<string, string | number | boolean | null> = { ...serverPayload };
    const choicesSummary: string[] = [];

    for (const field of conflictingFields) {
      const choice = parsed.data.fieldChoices[field] ?? 'SERVER';
      merged[field] = choice === 'LOCAL' ? localPayload[field] : serverPayload[field];
      choicesSummary.push(`${field}: ${choice === 'LOCAL' ? 'Local' : 'Server'}`);
    }

    // Apply winning field-level values back to the authoritative record and bump version
    if (conflict.entityType === 'PATIENT') {
      await prisma.patient.update({
        where: { id: conflict.entityId },
        data: {
          phone: merged.phone !== undefined ? String(merged.phone) : undefined,
          address: merged.address !== undefined ? String(merged.address) : undefined,
          emergencyContact: merged.emergencyContact !== undefined ? String(merged.emergencyContact) : undefined,
          primaryDiagnosis: merged.primaryDiagnosis !== undefined ? String(merged.primaryDiagnosis) : undefined,
          version: { increment: 1 },
        },
      });
    } else if (conflict.entityType === 'PRESCRIPTION') {
      await prisma.prescription.update({
        where: { id: conflict.entityId },
        data: {
          dosage: merged.dosage !== undefined ? String(merged.dosage) : undefined,
          frequency: merged.frequency !== undefined ? String(merged.frequency) : undefined,
          quantity: merged.quantity !== undefined ? Number(merged.quantity) : undefined,
          instructions: merged.instructions !== undefined ? String(merged.instructions) : undefined,
          version: { increment: 1 },
        },
      });
    }

    const summary = `Merged ${conflict.entityLabel} (${choicesSummary.join(', ')}).`;
    const resolved = await prisma.syncConflict.update({
      where: { id: conflict.id },
      data: {
        status: 'RESOLVED',
        resolutionSummary: summary,
        resolvedByName: req.user!.fullName,
        resolvedAt: new Date(),
      },
      include: { facility: true },
    });

    await recordAuditLog({
      actor: req.user!,
      action: 'SYNC_CONFLICT_RESOLVED',
      entityType: 'SYNC_CONFLICT',
      entityId: conflict.id,
      summary,
      facilityId: conflict.facilityId,
    });

    broadcastEvent('sync.completed', `Resolved sync conflict for ${conflict.patientName}.`, {
      facilityId: conflict.facilityId,
      entityId: conflict.id,
    });

    res.json({ conflict: serializeConflict(resolved), merged });
  } catch (err) {
    next(err);
  }
});

