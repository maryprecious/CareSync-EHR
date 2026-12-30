import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db/client.js';
import { DEMO_PASSWORD, seedDatabase } from '../db/seedData.js';

const app = createApp();
let token = '';

beforeAll(async () => {
  await seedDatabase(prisma);
  const res = await request(app).post('/api/auth/login').send({
    email: 'h.lindqvist@caresync.demo',
    password: DEMO_PASSWORD,
  });
  token = res.body.token;
});

describe('Offline Sync & Field-Level Conflict Resolution', () => {
  it('applies queued vitals idempotently and rejects duplicate replays', async () => {
    const id = `mut-test-${Date.now()}`;
    const body = {
      mutations: [
        {
          clientMutationId: id,
          entityType: 'VITAL',
          entityId: `vit-local-${Date.now()}`,
          patientId: 'pat-chen',
          action: 'CREATE',
          baseVersion: 0,
          payload: { systolicBp: 122, diastolicBp: 78, heartRate: 70, respiratoryRate: 16, temperatureC: 36.6, spo2: 99, weightKg: 71 },
          facilityId: 'fac-westside',
          queuedAt: new Date().toISOString(),
        },
      ],
    };

    const first = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    expect(first.status).toBe(200);
    expect(first.body.results[0].status).toBe('APPLIED');

    const second = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send(body);
    expect(second.status).toBe(200);
    expect(second.body.results[0].status).toBe('DUPLICATE');
  });

  it('detects diverging fields on stale version update and resolves field-by-field', async () => {
    const push = await request(app)
      .post('/api/sync/push')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mutations: [
          {
            clientMutationId: `mut-cnf-${Date.now()}`,
            entityType: 'PATIENT',
            entityId: 'pat-mensah',
            patientId: 'pat-mensah',
            action: 'UPDATE',
            baseVersion: 1,
            payload: { phone: '+233 24 999 0000', address: '99 Westside Lane' },
            facilityId: 'fac-westside',
            queuedAt: new Date().toISOString(),
          },
        ],
      });
    expect(push.status).toBe(200);
    expect(push.body.results[0].status).toBe('CONFLICT');
    const conflictId = push.body.results[0].conflictId;
    expect(conflictId).toBeTruthy();

    const resolve = await request(app)
      .post(`/api/sync/conflicts/${conflictId}/resolve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ fieldChoices: { phone: 'LOCAL', address: 'SERVER' } });
    expect(resolve.status).toBe(200);
    expect(resolve.body.conflict.status).toBe('RESOLVED');
    expect(resolve.body.merged.phone).toBe('+233 24 999 0000');
  });
});

