import request from 'supertest';
import { createApp } from '../src/app.js';
import { Incident } from '../src/models/Incident.js';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/db.js';

const app = createApp();
const MINUTE = 60 * 1000;

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

async function createIncident(service, severity, { ackAfter, resolveAfter } = {}) {
  const res = await request(app).post('/api/alerts').send({ service, type: 'errors', severity, message: 'test' });
  const id = res.body.incident._id;
  // Put exact times on the incident so the averages are easy to check.
  const firstAlertAt = new Date('2026-12-19T10:00:00Z');
  const after = (minutes) => (minutes == null ? null : new Date(firstAlertAt.getTime() + minutes * MINUTE));
  await Incident.updateOne(
    { _id: id },
    {
      firstAlertAt,
      investigatingAt: after(ackAfter),
      resolvedAt: after(resolveAfter),
      status: resolveAfter == null ? (ackAfter == null ? 'open' : 'investigating') : 'resolved',
      isOpen: resolveAfter == null,
    },
  );
}

describe('GET /api/stats', () => {
  test('returns zeros and nulls when there is no data', async () => {
    const res = await request(app).get('/api/stats');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      unresolvedTotal: 0,
      unresolvedBySeverity: { low: 0, medium: 0, high: 0, critical: 0 },
      avgMinutesToAcknowledge: null,
      avgMinutesToResolve: null,
    });
  });

  test('counts unresolved incidents by severity and averages the times', async () => {
    await createIncident('a', 'critical');
    await createIncident('b', 'high', { ackAfter: 10 });
    await createIncident('c', 'high', { ackAfter: 20, resolveAfter: 60 });
    await createIncident('d', 'low', { ackAfter: 5, resolveAfter: 30 });

    const res = await request(app).get('/api/stats');

    expect(res.body.unresolvedTotal).toBe(2); // resolved ones are not counted
    expect(res.body.unresolvedBySeverity).toEqual({ low: 0, medium: 0, high: 1, critical: 1 });
    expect(res.body.avgMinutesToAcknowledge).toBeCloseTo((10 + 20 + 5) / 3, 1);
    expect(res.body.avgMinutesToResolve).toBe(45);
  });
});
