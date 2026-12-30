import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db/client.js';
import { DEMO_PASSWORD, seedDatabase } from '../db/seedData.js';

const app = createApp();

beforeAll(async () => {
  await seedDatabase(prisma);
});

export async function loginAs(email: string): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({
    email,
    password: DEMO_PASSWORD,
  });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

describe('Auth & RBAC', () => {
  it('authenticates a clinician and returns session profile', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'dr.boateng@caresync.demo',
      password: DEMO_PASSWORD,
    });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe('PHYSICIAN');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${res.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('dr.boateng@caresync.demo');
  });

  it('rejects invalid credentials and unauthenticated requests', async () => {
    const bad = await request(app).post('/api/auth/login').send({
      email: 'dr.boateng@caresync.demo',
      password: 'WrongPassword!',
    });
    expect(bad.status).toBe(401);

    const unauth = await request(app).get('/api/patients');
    expect(unauth.status).toBe(401);
  });

  it('enforces Nurse boundaries (no audit, prescribing, pharmacy, or signing SOAP notes)', async () => {
    const nurseToken = await loginAs('h.lindqvist@caresync.demo');

    const verifyRes = await request(app)
      .patch('/api/pharmacy/orders/rx-1/verify')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({ action: 'VERIFY' });
    expect(verifyRes.status).toBe(403);

    const queueRes = await request(app)
      .get('/api/pharmacy/queue')
      .set('Authorization', `Bearer ${nurseToken}`);
    expect(queueRes.status).toBe(403);

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${nurseToken}`);
    expect(auditRes.status).toBe(403);

    const rxRes = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        patientId: 'pat-mensah',
        drugName: 'Lisinopril',
        genericName: 'Lisinopril',
        dosage: '10 mg',
        route: 'PO',
        frequency: 'QD',
        durationDays: 30,
        quantity: 30,
        refills: 0,
        instructions: 'Take daily',
      });
    expect(rxRes.status).toBe(403);

    const signAttempt = await request(app)
      .post('/api/patients/pat-mensah/encounters')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        encounterType: 'FOLLOW_UP',
        chiefComplaint: 'Nurse triage check',
        subjective: 'Feels well',
        objective: 'BP 126/80',
        assessment: 'Stable',
        plan: 'Monitor',
        icd10Codes: ['I10'],
        status: 'SIGNED',
      });
    expect(signAttempt.status).toBe(403);

    const vitalsRes = await request(app)
      .post('/api/patients/pat-mensah/vitals')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        systolicBp: 128,
        diastolicBp: 82,
        heartRate: 74,
        respiratoryRate: 16,
        temperatureC: 36.7,
        spo2: 98,
        weightKg: 74.0,
      });
    expect(vitalsRes.status).toBe(201);

    const draftRes = await request(app)
      .post('/api/patients/pat-mensah/encounters')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({
        encounterType: 'FOLLOW_UP',
        chiefComplaint: 'Nurse intake note',
        subjective: 'Reports good adherence',
        objective: 'BP 128/82',
        assessment: 'Triage complete',
        plan: 'Route to attending physician',
        icd10Codes: ['I10'],
        status: 'DRAFT',
      });
    expect(draftRes.status).toBe(201);
  });

  it('redacts SOAP notes for Pharmacist and blocks prescribing/audit/SOAP drafting', async () => {
    const pharmToken = await loginAs('e.vasquez@caresync.demo');

    const chart = await request(app)
      .get('/api/patients/pat-mensah')
      .set('Authorization', `Bearer ${pharmToken}`);
    expect(chart.status).toBe(200);
    expect(chart.body.patient.encounters).toEqual([]);
    expect(chart.body.patient.allergies.length).toBeGreaterThan(0);

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${pharmToken}`);
    expect(auditRes.status).toBe(403);

    const rxRes = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({
        patientId: 'pat-mensah',
        drugName: 'Lisinopril',
        genericName: 'Lisinopril',
        dosage: '10 mg',
        route: 'PO',
        frequency: 'QD',
        durationDays: 30,
        quantity: 30,
        refills: 0,
        instructions: 'Take daily',
      });
    expect(rxRes.status).toBe(403);

    const draftSoap = await request(app)
      .post('/api/assistant/patients/pat-mensah/soap-draft')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ visitNotes: 'Check adherence' });
    expect(draftSoap.status).toBe(403);

    const verifyRes = await request(app)
      .patch('/api/pharmacy/orders/rx-1/verify')
      .set('Authorization', `Bearer ${pharmToken}`)
      .send({ action: 'VERIFY' });
    expect(verifyRes.status).toBe(200);
  });

  it('restricts Admin to demographics & audit logs with zero clinical data access', async () => {
    const adminToken = await loginAs('s.adeyemi@caresync.demo');

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(auditRes.status).toBe(200);

    const chart = await request(app)
      .get('/api/patients/pat-mensah')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(chart.status).toBe(200);
    expect(chart.body.patient.mrn).toBe('MRN-048291');
    expect(chart.body.patient.allergies).toEqual([]);
    expect(chart.body.patient.vitals).toEqual([]);
    expect(chart.body.patient.labs).toEqual([]);
    expect(chart.body.patient.encounters).toEqual([]);
    expect(chart.body.patient.prescriptions).toEqual([]);
    expect(chart.body.patient.problems).toEqual([]);

    const rxRes = await request(app)
      .post('/api/prescriptions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        patientId: 'pat-mensah',
        drugName: 'Lisinopril',
        genericName: 'Lisinopril',
        dosage: '10 mg',
        route: 'PO',
        frequency: 'QD',
        durationDays: 30,
        quantity: 30,
        refills: 0,
        instructions: 'Take daily',
      });
    expect(rxRes.status).toBe(403);

    const verifyRes = await request(app)
      .patch('/api/pharmacy/orders/rx-1/verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'VERIFY' });
    expect(verifyRes.status).toBe(403);

    const assistantRes = await request(app)
      .get('/api/assistant/patients/pat-mensah/brief')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(assistantRes.status).toBe(403);
  });

  it('blocks Physician from audit logs and pharmacy dispensing verification while showing signed notes', async () => {
    const docToken = await loginAs('dr.boateng@caresync.demo');

    const chart = await request(app)
      .get('/api/patients/pat-mensah')
      .set('Authorization', `Bearer ${docToken}`);
    expect(chart.status).toBe(200);
    expect(chart.body.patient.encounters.some((e: { status: string }) => e.status === 'SIGNED')).toBe(true);
    // Nurse's draft encounter must not leak to the Physician
    expect(
      chart.body.patient.encounters.some(
        (e: { status: string; chiefComplaint: string }) =>
          e.status === 'DRAFT' && e.chiefComplaint === 'Nurse intake note',
      ),
    ).toBe(false);

    const auditRes = await request(app)
      .get('/api/audit')
      .set('Authorization', `Bearer ${docToken}`);
    expect(auditRes.status).toBe(403);

    const verifyRes = await request(app)
      .patch('/api/pharmacy/orders/rx-1/verify')
      .set('Authorization', `Bearer ${docToken}`)
      .send({ action: 'VERIFY' });
    expect(verifyRes.status).toBe(403);
  });

  it('scopes Medical Virtual Assistant to coordination follow-up and blocks clinical access', async () => {
    const mvaToken = await loginAs('m.osei@caresync.demo');

    const chart = await request(app)
      .get('/api/patients/pat-mensah')
      .set('Authorization', `Bearer ${mvaToken}`);
    expect(chart.status).toBe(200);
    expect(chart.body.patient.mrn).toBe('MRN-048291');
    expect(chart.body.patient.allergies).toEqual([]);
    expect(chart.body.patient.vitals).toEqual([]);
    expect(chart.body.patient.labs).toEqual([]);
    expect(chart.body.patient.encounters).toEqual([]);
    expect(chart.body.patient.prescriptions).toEqual([]);
    expect(chart.body.patient.problems).toEqual([]);

    const followUp = await request(app)
      .get('/api/assistant/patients/pat-mensah/follow-up')
      .set('Authorization', `Bearer ${mvaToken}`);
    expect(followUp.status).toBe(200);
    expect(Array.isArray(followUp.body.followUp.preVisitChecklist)).toBe(true);
    expect(Array.isArray(followUp.body.followUp.medicationSchedule)).toBe(true);

    expect((await request(app).get('/api/audit').set('Authorization', `Bearer ${mvaToken}`)).status).toBe(403);
    expect((await request(app).get('/api/pharmacy/queue').set('Authorization', `Bearer ${mvaToken}`)).status).toBe(403);
    expect((await request(app).get('/api/assistant/patients/pat-mensah/brief').set('Authorization', `Bearer ${mvaToken}`)).status).toBe(403);
    expect((await request(app).get('/api/assistant/patients/pat-mensah/pharmacology').set('Authorization', `Bearer ${mvaToken}`)).status).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/assistant/patients/pat-mensah/soap-draft')
          .set('Authorization', `Bearer ${mvaToken}`)
          .send({ visitNotes: 'Pre-visit call' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/prescriptions')
          .set('Authorization', `Bearer ${mvaToken}`)
          .send({
            patientId: 'pat-mensah',
            drugName: 'Lisinopril',
            genericName: 'Lisinopril',
            dosage: '10 mg',
            route: 'PO',
            frequency: 'QD',
            durationDays: 30,
            quantity: 30,
            refills: 0,
            instructions: 'Take daily',
          })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch('/api/pharmacy/orders/rx-1/verify')
          .set('Authorization', `Bearer ${mvaToken}`)
          .send({ action: 'VERIFY' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/patients/pat-mensah/vitals')
          .set('Authorization', `Bearer ${mvaToken}`)
          .send({
            systolicBp: 120,
            diastolicBp: 80,
            heartRate: 72,
            respiratoryRate: 16,
            temperatureC: 36.6,
            spo2: 99,
            weightKg: 70,
          })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/patients/pat-mensah/encounters')
          .set('Authorization', `Bearer ${mvaToken}`)
          .send({
            encounterType: 'FOLLOW_UP',
            chiefComplaint: 'Scheduling call',
            subjective: 'Confirmed visit',
            objective: 'N/A',
            assessment: 'N/A',
            plan: 'Visit booked',
            icd10Codes: ['I10'],
            status: 'DRAFT',
          })
      ).status,
    ).toBe(403);
  });

  it('registers a custom user, allows login, rejects duplicates, and hides registered users from demo-accounts', async () => {
    const email = `custom-${Date.now()}@hospital.test`;
    const password = 'MyOwnPassword123!';

    const reg = await request(app).post('/api/auth/register').send({
      fullName: 'Jordan Mensah',
      email,
      password,
      role: 'NURSE',
      facilityId: 'fac-westside',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.token).toBeTruthy();
    expect(reg.body.user.email).toBe(email);
    expect(reg.body.user.role).toBe('NURSE');
    expect(reg.body.user.facilityId).toBe('fac-westside');

    const login = await request(app).post('/api/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    expect(login.body.user.fullName).toBe('Jordan Mensah');

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Duplicate User',
      email,
      password,
      role: 'PHYSICIAN',
    });
    expect(dup.status).toBe(409);

    const demoList = await request(app).get('/api/auth/demo-accounts');
    expect(demoList.status).toBe(200);
    expect(
      demoList.body.accounts.some((acc: { email: string }) => acc.email === email),
    ).toBe(false);

    await prisma.user.delete({ where: { email } }).catch(() => {});
  });
});

