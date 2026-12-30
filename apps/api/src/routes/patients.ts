import crypto from 'node:crypto';
import { Router } from 'express';
import {
  CreateAllergySchema,
  CreateEncounterSchema,
  CreateImmunizationSchema,
  CreateLabSchema,
  CreateVitalSchema,
  flagLabResult,
} from '@caresync/shared';
import { prisma } from '../db/client.js';
import {
  serializeAllergy,
  serializeEncounter,
  serializeImmunization,
  serializeLab,
  serializePatientDetail,
  serializePatientSummary,
  serializeVital,
} from '../lib/serializers.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { recordAuditLog } from '../services/audit.js';
import { broadcastEvent } from '../services/sse.js';

export const patientsRouter = Router();
patientsRouter.use(requireAuth);

const fullPatientInclude = {
  primaryFacility: true,
  allergies: { orderBy: { recordedAt: 'desc' as const } },
  vitals: { orderBy: { recordedAt: 'desc' as const } },
  labs: { orderBy: { collectedAt: 'desc' as const } },
  encounters: { orderBy: { updatedAt: 'desc' as const } },
  prescriptions: { orderBy: { createdAt: 'desc' as const } },
  immunizations: { orderBy: { createdAt: 'desc' as const } },
};

patientsRouter.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const facilityId = typeof req.query.facilityId === 'string' ? req.query.facilityId : undefined;

    const rows = await prisma.patient.findMany({
      where: facilityId ? { primaryFacilityId: facilityId } : undefined,
      include: fullPatientInclude,
      orderBy: { lastName: 'asc' },
    });

    const filtered = q
      ? rows.filter((p) =>
          `${p.firstName} ${p.lastName} ${p.mrn} ${p.primaryDiagnosis}`.toLowerCase().includes(q),
        )
      : rows;

    res.json({ patients: filtered.map(serializePatientSummary) });
  } catch (err) {
    next(err);
  }
});

patientsRouter.get('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const patient = await prisma.patient.findUnique({
      where: { id: String(req.params.id) },
      include: fullPatientInclude,
    });
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }

    const detail = serializePatientDetail(patient);
    const role = req.user!.role;

    if (role === 'ADMIN' || role === 'MEDICAL_VA') {
      res.json({
        patient: {
          ...detail,
          allergies: [],
          vitals: [],
          labs: [],
          encounters: [],
          prescriptions: [],
          problems: [],
          immunizations: [],
        },
      });
      return;
    }

    if (role === 'PHARMACIST') {
      res.json({
        patient: {
          ...detail,
          encounters: [],
        },
      });
      return;
    }

    // Physicians and Nurses see signed notes and their own drafts only
    res.json({
      patient: {
        ...detail,
        encounters: detail.encounters.filter(
          (e) => e.status === 'SIGNED' || e.authorId === req.user!.id,
        ),
      },
    });
  } catch (err) {
    next(err);
  }
});

patientsRouter.post(
  '/:id/vitals',
  requireRole('PHYSICIAN', 'NURSE'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = CreateVitalSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid vitals payload.', details: parsed.error.flatten() });
        return;
      }

      const patient = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      const vital = await prisma.vitalSign.create({
        data: {
          id: `vit-${crypto.randomUUID()}`,
          patientId: patient.id,
          systolicBp: parsed.data.systolicBp,
          diastolicBp: parsed.data.diastolicBp,
          heartRate: parsed.data.heartRate,
          respiratoryRate: parsed.data.respiratoryRate,
          temperatureC: parsed.data.temperatureC,
          spo2: parsed.data.spo2,
          weightKg: parsed.data.weightKg,
          recordedAt: parsed.data.recordedAt ? new Date(parsed.data.recordedAt) : new Date(),
          recordedBy: req.user!.fullName,
          facilityId: req.user!.facilityId,
        },
      });

      await recordAuditLog({
        actor: req.user!,
        action: 'VITAL_RECORDED',
        entityType: 'VITAL',
        entityId: vital.id,
        summary: `Recorded vitals (${vital.systolicBp}/${vital.diastolicBp} mmHg, HR ${vital.heartRate}) for ${patient.mrn}.`,
      });

      broadcastEvent('vital.recorded', `Updated vitals recorded for ${patient.lastName}, ${patient.firstName}.`, {
        facilityId: req.user!.facilityId,
        entityId: patient.id,
      });

      res.status(201).json({ vital: serializeVital(vital) });
    } catch (err) {
      next(err);
    }
  },
);

patientsRouter.post(
  '/:id/labs',
  requireRole('PHYSICIAN', 'NURSE'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = CreateLabSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid lab payload.', details: parsed.error.flatten() });
        return;
      }

      const patient = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      const flag = flagLabResult(parsed.data.value, parsed.data.refLow, parsed.data.refHigh);

      const lab = await prisma.labResult.create({
        data: {
          id: `lab-${crypto.randomUUID()}`,
          patientId: patient.id,
          testCode: parsed.data.testCode.toUpperCase(),
          testName: parsed.data.testName,
          category: parsed.data.category,
          value: parsed.data.value,
          unit: parsed.data.unit,
          refLow: parsed.data.refLow,
          refHigh: parsed.data.refHigh,
          flag,
          collectedAt: parsed.data.collectedAt ? new Date(parsed.data.collectedAt) : new Date(),
          facilityId: req.user!.facilityId,
        },
      });

      await recordAuditLog({
        actor: req.user!,
        action: 'LAB_RECORDED',
        entityType: 'LAB',
        entityId: lab.id,
        summary: `Added lab ${lab.testName} ${lab.value} ${lab.unit} (${flag}) for ${patient.mrn}.`,
      });

      res.status(201).json({ lab: serializeLab(lab) });
    } catch (err) {
      next(err);
    }
  },
);

patientsRouter.post(
  '/:id/allergies',
  requireRole('PHYSICIAN', 'PHARMACIST', 'NURSE'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = CreateAllergySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid allergy payload.', details: parsed.error.flatten() });
        return;
      }

      const patient = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      const allergy = await prisma.allergy.create({
        data: {
          id: `alg-${crypto.randomUUID()}`,
          patientId: patient.id,
          substance: parsed.data.substance,
          substanceClass: parsed.data.substanceClass,
          severity: parsed.data.severity,
          reaction: parsed.data.reaction,
          recordedAt: parsed.data.recordedAt ? new Date(parsed.data.recordedAt) : new Date(),
          facilityId: req.user!.facilityId,
        },
      });

      await recordAuditLog({
        actor: req.user!,
        action: 'ALLERGY_RECORDED',
        entityType: 'ALLERGY',
        entityId: allergy.id,
        summary: `Documented ${allergy.severity} allergy to ${allergy.substance} for ${patient.mrn}.`,
      });

      res.status(201).json({ allergy: serializeAllergy(allergy) });
    } catch (err) {
      next(err);
    }
  },
);

patientsRouter.post(
  '/:id/encounters',
  requireRole('PHYSICIAN', 'NURSE'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = CreateEncounterSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid encounter payload.', details: parsed.error.flatten() });
        return;
      }

      if (req.user!.role === 'NURSE' && parsed.data.status === 'SIGNED') {
        res.status(403).json({
          error: 'Only Physicians may sign and lock clinical SOAP encounters.',
        });
        return;
      }

      if (parsed.data.aiDraftUsed && parsed.data.status === 'SIGNED' && !parsed.data.clinicianAttested) {
        res.status(400).json({
          error: 'Draft-assisted encounters require explicit clinician review attestation before signing.',
        });
        return;
      }

      const patient = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      const encounter = await prisma.encounter.create({
        data: {
          id: `enc-${crypto.randomUUID()}`,
          patientId: patient.id,
          encounterType: parsed.data.encounterType,
          chiefComplaint: parsed.data.chiefComplaint,
          subjective: parsed.data.subjective,
          objective: parsed.data.objective,
          assessment: parsed.data.assessment,
          plan: parsed.data.plan,
          icd10CodesJson: JSON.stringify(parsed.data.icd10Codes),
          status: parsed.data.status,
          authorId: req.user!.id,
          authorName: req.user!.fullName,
          aiDraftUsed: parsed.data.aiDraftUsed,
          clinicianAttested: parsed.data.clinicianAttested,
          signedAt: parsed.data.status === 'SIGNED' ? new Date() : null,
          facilityId: req.user!.facilityId,
        },
      });

      await recordAuditLog({
        actor: req.user!,
        action: encounter.status === 'SIGNED' ? 'ENCOUNTER_SIGNED' : 'ENCOUNTER_DRAFTED',
        entityType: 'ENCOUNTER',
        entityId: encounter.id,
        summary: `${encounter.status === 'SIGNED' ? 'Signed' : 'Saved draft'} SOAP encounter for ${patient.mrn} (${parsed.data.icd10Codes.join(', ')}).`,
      });

      if (encounter.status === 'SIGNED') {
        broadcastEvent('encounter.signed', `SOAP encounter signed for ${patient.lastName}, ${patient.firstName}.`, {
          facilityId: req.user!.facilityId,
          entityId: encounter.id,
        });
      }

      res.status(201).json({ encounter: serializeEncounter(encounter) });
    } catch (err) {
      next(err);
    }
  },
);

patientsRouter.post(
  '/:id/immunizations',
  requireRole('PHYSICIAN', 'NURSE'),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = CreateImmunizationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid immunization payload.', details: parsed.error.flatten() });
        return;
      }

      const patient = await prisma.patient.findUnique({ where: { id: String(req.params.id) } });
      if (!patient) {
        res.status(404).json({ error: 'Patient record not found.' });
        return;
      }

      const imm = await prisma.immunization.create({
        data: {
          id: `imm-${crypto.randomUUID()}`,
          patientId: patient.id,
          vaccineName: parsed.data.vaccineName,
          cvxCode: parsed.data.cvxCode,
          doseLabel: parsed.data.doseLabel,
          status: parsed.data.status,
          administeredDate: parsed.data.administeredDate ?? (parsed.data.status === 'ADMINISTERED' ? new Date().toISOString().slice(0, 10) : null),
          dueDate: parsed.data.dueDate ?? null,
          lotNumber: parsed.data.lotNumber ?? null,
          administeredBy: parsed.data.status === 'ADMINISTERED' ? req.user!.fullName : null,
          facilityId: req.user!.facilityId,
        },
      });

      await recordAuditLog({
        actor: req.user!,
        action: 'IMMUNIZATION_RECORDED',
        entityType: 'IMMUNIZATION',
        entityId: imm.id,
        summary: `Recorded ${imm.vaccineName} (${imm.status}) for ${patient.mrn}.`,
      });

      res.status(201).json({ immunization: serializeImmunization(imm) });
    } catch (err) {
      next(err);
    }
  },
);

