import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db/client.js';
import { DEMO_PASSWORD, seedDatabase } from '../db/seedData.js';

const app = createApp();
let physicianToken = '';

beforeAll(async () => {
  await seedDatabase(prisma);
  const res = await request(app).post('/api/auth/login').send({
    email: 'dr.boateng@caresync.demo',
    password: DEMO_PASSWORD,
  });
  physicianToken = res.body.token;
});

describe('Clinical Chart & SOAP Encounters', () => {
  it('returns structured 4-zone patient chart with allergies and abnormal labs', async () => {
    const res = await request(app)
      .get('/api/patients/pat-mensah')
      .set('Authorization', `Bearer ${physicianToken}`);
    expect(res.status).toBe(200);
    expect(res.body.patient.mrn).toBe('MRN-048291');
    expect(res.body.patient.allergies.length).toBeGreaterThanOrEqual(2);
    expect(res.body.patient.labs.some((l: { flag: string }) => l.flag === 'H')).toBe(true);
    expect(res.body.patient.labs.some((l: { flag: string }) => l.flag === 'L')).toBe(true);
  });

  it('auto-flags high and low laboratory results on creation', async () => {
    const highLab = await request(app)
      .post('/api/patients/pat-mensah/labs')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({
        testCode: 'GLU-T',
        testName: 'Test Glucose',
        category: 'Endocrine',
        value: 11.4,
        unit: 'mmol/L',
        refLow: 3.9,
        refHigh: 5.5,
      });
    expect(highLab.status).toBe(201);
    expect(highLab.body.lab.flag).toBe('H');

    const lowLab = await request(app)
      .post('/api/patients/pat-mensah/labs')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({
        testCode: 'K-T',
        testName: 'Test Potassium',
        category: 'BMP',
        value: 2.9,
        unit: 'mmol/L',
        refLow: 3.5,
        refHigh: 5.1,
      });
    expect(lowLab.status).toBe(201);
    expect(lowLab.body.lab.flag).toBe('L');
  });

  it('requires explicit clinician attestation when signing an assistant-drafted SOAP note', async () => {
    const blocked = await request(app)
      .post('/api/patients/pat-mensah/encounters')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({
        encounterType: 'FOLLOW_UP',
        chiefComplaint: 'BP follow-up',
        subjective: 'Feels well today on current therapy.',
        objective: 'BP 134/82 mmHg, HR 72 bpm.',
        assessment: 'Hypertension improving.',
        plan: 'Continue current dose and recheck in 4 weeks.',
        icd10Codes: ['I10'],
        status: 'SIGNED',
        aiDraftUsed: true,
        clinicianAttested: false,
      });
    expect(blocked.status).toBe(400);

    const signed = await request(app)
      .post('/api/patients/pat-mensah/encounters')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({
        encounterType: 'FOLLOW_UP',
        chiefComplaint: 'BP follow-up',
        subjective: 'Feels well today on current therapy.',
        objective: 'BP 134/82 mmHg, HR 72 bpm.',
        assessment: 'Hypertension improving.',
        plan: 'Continue current dose and recheck in 4 weeks.',
        icd10Codes: ['I10'],
        status: 'SIGNED',
        aiDraftUsed: true,
        clinicianAttested: true,
      });
    expect(signed.status).toBe(201);
    expect(signed.body.encounter.status).toBe('SIGNED');
  });
});

