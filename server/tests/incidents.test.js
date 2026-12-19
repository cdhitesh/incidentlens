import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/db.js';

const app = createApp();

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

async function sendAlert(service, type, severity = 'medium') {
  const res = await request(app).post('/api/alerts').send({ service, type, severity, message: 'test' });
  return res.body.incident._id;
}

describe('GET /api/incidents', () => {
  test('lists newest activity first, without the timeline', async () => {
    await sendAlert('payments-api', 'latency');
    await sendAlert('auth-service', 'errors');

    const res = await request(app).get('/api/incidents');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((i) => i.service)).toEqual(['auth-service', 'payments-api']);
    expect(res.body.items[0].timeline).toBeUndefined();
  });

  test('filters by status and severity', async () => {
    const id = await sendAlert('payments-api', 'latency', 'high');
    await sendAlert('auth-service', 'errors', 'low');
    await request(app).patch(`/api/incidents/${id}/status`).send({ status: 'investigating' });

    const byStatus = await request(app).get('/api/incidents?status=investigating');
    const bySeverity = await request(app).get('/api/incidents?severity=low');

    expect(byStatus.body.items.map((i) => i.service)).toEqual(['payments-api']);
    expect(bySeverity.body.items.map((i) => i.service)).toEqual(['auth-service']);
  });

  test('service search is partial and case-insensitive', async () => {
    await sendAlert('payments-api', 'latency');
    await sendAlert('auth-service', 'errors');

    const res = await request(app).get('/api/incidents?service=PAY');

    expect(res.body.items.map((i) => i.service)).toEqual(['payments-api']);
  });

  test('regex characters in the search are treated as plain text', async () => {
    await sendAlert('payments-api', 'latency');

    const res = await request(app).get('/api/incidents?service=' + encodeURIComponent('pay.*'));

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  test('paginates results', async () => {
    await sendAlert('a', 'x');
    await sendAlert('b', 'x');
    await sendAlert('c', 'x');

    const res = await request(app).get('/api/incidents?page=2&limit=2');

    expect(res.body).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
    expect(res.body.items).toHaveLength(1);
  });

  test('rejects invalid query values', async () => {
    const res = await request(app).get('/api/incidents?limit=1000&status=closed');

    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.path).sort()).toEqual(['limit', 'status']);
  });
});

describe('GET /api/incidents/:id', () => {
  test('returns the incident with its alerts, newest first', async () => {
    const id = await sendAlert('payments-api', 'latency', 'low');
    await sendAlert('payments-api', 'latency', 'high');

    const res = await request(app).get(`/api/incidents/${id}`);

    expect(res.status).toBe(200);
    expect(res.body.alerts).toHaveLength(2);
    expect(res.body.alerts[0].severity).toBe('high');
    expect(res.body.timeline.length).toBeGreaterThan(0);
  });

  test('returns 404 for an id that does not exist', async () => {
    const res = await request(app).get('/api/incidents/000000000000000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('INCIDENT_NOT_FOUND');
  });

  test('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/incidents/not-an-id');
    expect(res.status).toBe(400);
  });
});
