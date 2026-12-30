import { Router } from 'express';
import {
  buildChartBrief,
  buildPatientFollowUp,
  buildPharmacologyReview,
  draftSoapEncounter,
  SoapDraftRequestSchema,
} from '@caresync/shared';
import { prisma } from '../db/client.js';
import { serializePatientDetail } from '../lib/serializers.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const assistantRouter = Router();
assistantRouter.use(requireAuth);

async function loadPatient(id: string) {
  const row = await prisma.patient.findUnique({
    where: { id },
    include: {
      primaryFacility: true,
      allergies: { orderBy: { recordedAt: 'desc' } },
      vitals: { orderBy: { recordedAt: 'desc' } },
      labs: { orderBy: { collectedAt: 'desc' } },
      encounters: { orderBy: { updatedAt: 'desc' } },
      prescriptions: { orderBy: { createdAt: 'desc' } },
    },
  });
  return row ? serializePatientDetail(row) : null;
}

assistantRouter.get('/patients/:id/brief', requireRole('PHYSICIAN', 'PHARMACIST', 'NURSE'), async (req, res, next) => {
  try {
    const patient = await loadPatient(String(req.params.id));
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    res.json({ brief: buildChartBrief(patient) });
  } catch (err) {
    next(err);
  }
});

assistantRouter.post('/patients/:id/soap-draft', requireRole('PHYSICIAN'), async (req, res, next) => {
  try {
    const parsed = SoapDraftRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Provide brief visit notes to draft a SOAP summary.' });
      return;
    }
    const patient = await loadPatient(String(req.params.id));
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    res.json({ draft: draftSoapEncounter(patient, parsed.data.visitNotes, parsed.data.focus) });
  } catch (err) {
    next(err);
  }
});

assistantRouter.get('/patients/:id/pharmacology', requireRole('PHYSICIAN', 'PHARMACIST', 'NURSE'), async (req, res, next) => {
  try {
    const patient = await loadPatient(String(req.params.id));
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    res.json({ report: buildPharmacologyReview(patient) });
  } catch (err) {
    next(err);
  }
});

assistantRouter.get('/patients/:id/follow-up', requireRole('PHYSICIAN', 'PHARMACIST', 'NURSE', 'MEDICAL_VA'), async (req, res, next) => {
  try {
    const patient = await loadPatient(String(req.params.id));
    if (!patient) {
      res.status(404).json({ error: 'Patient record not found.' });
      return;
    }
    res.json({ followUp: buildPatientFollowUp(patient) });
  } catch (err) {
    next(err);
  }
});

