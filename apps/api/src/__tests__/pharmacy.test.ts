import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db/client.js';
import { DEMO_PASSWORD, seedDatabase } from '../db/seedData.js';

const app = createApp();
let physicianToken = '';
let pharmacistToken = '';

beforeAll(async () => {
  await seedDatabase(prisma);
  const p1 = await request(app).post('/api/auth/login').send({
    email: 'dr.boateng@caresync.demo',
    password: DEMO_PASSWORD,
  });
  physicianToken = p1.body.token;

  const p2 = await request(app).post('/api/auth/login').send({
    email: 'e.vasquez@caresync.demo',
    password: DEMO_PASSWORD,
  });
  pharmacistToken = p2.body.token;
});

describe('Pharmacy Safety Checks & Verification Workflow', () => {
  it('flags severe Penicillin cross-reactivity when checking Amoxicillin for Ama Mensah', async () => {
    const res = await request(app)
      .post('/api/prescriptions/safety-check')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({ patientId: 'pat-mensah', drugName: 'Amoxicillin' });
    expect(res.status).toBe(200);
    expect(res.body.alerts.length).toBeGreaterThan(0);
    expect(res.body.alerts[0].category).toBe('ALLERGY');
    expect(res.body.alerts[0].severity).toBe('SEVERE');
  });

  it('blocks Warfarin + Fluconazole without override rationale, then allows with rationale', async () => {
    const blocked = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({
        patientId: 'pat-okafor',
        drugName: 'Fluconazole',
        genericName: 'Fluconazole',
        dosage: '150 mg',
        route: 'PO',
        frequency: 'QD',
        durationDays: 7,
        quantity: 7,
      });
    expect(blocked.status).toBe(422);
    expect(blocked.body.alerts.some((a: { category: string }) => a.category === 'DRUG_INTERACTION')).toBe(true);

    const allowed = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${physicianToken}`)
      .send({
        patientId: 'pat-okafor',
        drugName: 'Fluconazole',
        genericName: 'Fluconazole',
        dosage: '150 mg',
        route: 'PO',
        frequency: 'QD',
        durationDays: 7,
        quantity: 7,
        overrideReason: 'Refractory infection; warfarin reduced and INR recheck in 48h.',
      });
    expect(allowed.status).toBe(201);
    expect(allowed.body.prescription.status).toBe('FLAGGED_INTERACTION');
  });

  it('allows Pharmacist to perform generic substitution and dispense', async () => {
    const sub = await request(app)
      .patch('/api/pharmacy/orders/rx-1/verify')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({
        action: 'SUBSTITUTE_GENERIC',
        substitutedDrug: 'Metformin HCl ER 1000 mg',
        pharmacistNote: 'Substituted per formulary savings protocol.',
      });
    expect(sub.status).toBe(200);
    expect(sub.body.order.substitutedDrug).toBe('Metformin HCl ER 1000 mg');
    expect(sub.body.order.status).toBe('VERIFIED');

    const disp = await request(app)
      .patch('/api/pharmacy/orders/rx-1/verify')
      .set('Authorization', `Bearer ${pharmacistToken}`)
      .send({ action: 'DISPENSE', counsellingConfirmed: true });
    expect(disp.status).toBe(200);
    expect(disp.body.order.status).toBe('DISPENSED');
    expect(disp.body.order.counsellingConfirmed).toBe(true);
  });
});

