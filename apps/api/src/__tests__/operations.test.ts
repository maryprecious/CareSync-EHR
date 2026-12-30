import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db/client.js';
import { seedDatabase } from '../db/seedData.js';
import { loginAs } from './auth.test.js';

const app = createApp();

beforeAll(async () => {
  await seedDatabase(prisma);
});

describe('Enterprise Operations Modules & RBAC', () => {
  it('allows Admin and Medical VA to manage billing while blocking clinicians', async () => {
    const adminToken = await loginAs('s.adeyemi@caresync.demo');
    const mvaToken = await loginAs('m.osei@caresync.demo');
    const docToken = await loginAs('dr.boateng@caresync.demo');
    const nurseToken = await loginAs('h.lindqvist@caresync.demo');

    expect((await request(app).get('/api/billing/invoices').set('Authorization', `Bearer ${docToken}`)).status).toBe(403);
    expect((await request(app).get('/api/billing/invoices').set('Authorization', `Bearer ${nurseToken}`)).status).toBe(403);

    const list = await request(app).get('/api/billing/invoices').set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.invoices.length).toBeGreaterThanOrEqual(5);

    const created = await request(app)
      .post('/api/billing/invoices')
      .set('Authorization', `Bearer ${mvaToken}`)
      .send({
        patientId: 'pat-mensah',
        serviceDescription: 'Telehealth Follow-Up',
        cptCode: '99213',
        icd10Code: 'I10',
        payerName: 'Apex Health Insurance',
        amount: 95,
        copay: 15,
        status: 'INSURANCE_PENDING',
        dueDate: '2027-02-01',
      });
    expect(created.status).toBe(201);
    expect(created.body.invoice.claimReference).toBeTruthy();

    const paid = await request(app)
      .patch(`/api/billing/invoices/${created.body.invoice.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'PAID' });
    expect(paid.status).toBe(200);
    expect(paid.body.invoice.status).toBe('PAID');
  });

  it('enforces CPOE orders & referral privacy boundaries', async () => {
    const docToken = await loginAs('dr.boateng@caresync.demo');
    const nurseToken = await loginAs('h.lindqvist@caresync.demo');
    const mvaToken = await loginAs('m.osei@caresync.demo');

    // Medical VA blocked from diagnostic lab/imaging orders
    expect((await request(app).get('/api/orders').set('Authorization', `Bearer ${mvaToken}`)).status).toBe(403);

    // Nurse cannot place new diagnostic orders, only collect/result
    expect(
      (
        await request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${nurseToken}`)
          .send({ patientId: 'pat-mensah', kind: 'LAB', orderCode: 'TSH', orderName: 'Thyroid Panel', priority: 'ROUTINE' })
      ).status,
    ).toBe(403);

    const ord = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${docToken}`)
      .send({ patientId: 'pat-mensah', kind: 'LAB', orderCode: 'TSH', orderName: 'Thyroid Panel', priority: 'ROUTINE' });
    expect(ord.status).toBe(201);

    const collected = await request(app)
      .patch(`/api/orders/${ord.body.order.id}/status`)
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({ status: 'COLLECTED' });
    expect(collected.status).toBe(200);

    // Referral clinicalSummary must be redacted for Medical VA
    const mvaRefs = await request(app).get('/api/referrals').set('Authorization', `Bearer ${mvaToken}`);
    expect(mvaRefs.status).toBe(200);
    expect(mvaRefs.body.referrals.length).toBeGreaterThanOrEqual(3);
    for (const r of mvaRefs.body.referrals) {
      expect(r.clinicalSummary).toBe('');
    }

    const docRefs = await request(app).get('/api/referrals').set('Authorization', `Bearer ${docToken}`);
    expect(docRefs.status).toBe(200);
    expect(docRefs.body.referrals.some((r: { clinicalSummary: string }) => r.clinicalSummary.length > 10)).toBe(true);
  });

  it('scopes staff management, patient messaging, and immunizations by role', async () => {
    const adminToken = await loginAs('s.adeyemi@caresync.demo');
    const docToken = await loginAs('dr.boateng@caresync.demo');
    const nurseToken = await loginAs('h.lindqvist@caresync.demo');
    const mvaToken = await loginAs('m.osei@caresync.demo');

    // Only Admin can update staff shifts/availability
    expect(
      (await request(app).patch('/api/staff/stf-3').set('Authorization', `Bearer ${nurseToken}`).send({ availability: 'ON_BREAK' })).status,
    ).toBe(403);
    const updatedStaff = await request(app)
      .patch('/api/staff/stf-3')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ availability: 'ON_BREAK' });
    expect(updatedStaff.status).toBe(200);
    expect(updatedStaff.body.member.availability).toBe('ON_BREAK');

    // Admin blocked from patient messaging
    expect((await request(app).get('/api/messages').set('Authorization', `Bearer ${adminToken}`)).status).toBe(403);
    const mvaMsgs = await request(app).get('/api/messages').set('Authorization', `Bearer ${mvaToken}`);
    expect(mvaMsgs.status).toBe(200);
    expect(mvaMsgs.body.messages.length).toBeGreaterThanOrEqual(5);

    // Immunizations: Nurse/Physician can record; Medical VA blocked & redacted
    expect(
      (
        await request(app)
          .post('/api/patients/pat-mensah/immunizations')
          .set('Authorization', `Bearer ${mvaToken}`)
          .send({ vaccineName: 'Tdap', cvxCode: '115', doseLabel: '0.5 mL IM', status: 'ADMINISTERED' })
      ).status,
    ).toBe(403);

    const immRes = await request(app)
      .post('/api/patients/pat-mensah/immunizations')
      .set('Authorization', `Bearer ${nurseToken}`)
      .send({ vaccineName: 'Shingrix (Dose 1)', cvxCode: '187', doseLabel: '0.5 mL IM', status: 'ADMINISTERED', lotNumber: 'SH26-10' });
    expect(immRes.status).toBe(201);

    const docChart = await request(app).get('/api/patients/pat-mensah').set('Authorization', `Bearer ${docToken}`);
    expect(docChart.body.patient.immunizations.length).toBeGreaterThanOrEqual(3);

    const mvaChart = await request(app).get('/api/patients/pat-mensah').set('Authorization', `Bearer ${mvaToken}`);
    expect(mvaChart.body.patient.immunizations).toEqual([]);
  });
});

