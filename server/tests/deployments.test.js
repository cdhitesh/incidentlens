import request from 'supertest';
import { createApp } from '../src/app.js';
import { Deployment } from '../src/models/Deployment.js';
import { findRelatedDeployments } from '../src/services/deployment.service.js';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/db.js';

const app = createApp();
const MINUTE = 60 * 1000;

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

const valid = { service: 'payments-api', version: '2.4.0', author: 'asha' };

function deploy(service, deployedAt) {
  return Deployment.create({ service, version: '1.0.0', author: 'test', deployedAt });
}

describe('POST /api/deployments', () => {
  test('creates a deployment and uses "now" when deployedAt is missing', async () => {
    const before = Date.now();
    const res = await request(app).post('/api/deployments').send({ ...valid, service: '  payments-api  ' });

    expect(res.status).toBe(201);
    expect(res.body.service).toBe('payments-api');
    expect(new Date(res.body.deployedAt).getTime()).toBeGreaterThanOrEqual(before);
  });

  test('keeps a given deployedAt', async () => {
    const res = await request(app)
      .post('/api/deployments')
      .send({ ...valid, description: 'New SDK', deployedAt: '2026-12-01T10:30:00Z' });

    expect(res.status).toBe(201);
    expect(res.body.deployedAt).toBe('2026-12-01T10:30:00.000Z');
    expect(res.body.description).toBe('New SDK');
  });

  test.each([
    ['missing author', { service: 'payments-api', version: '1.0.0' }],
    ['empty service', { ...valid, service: '   ' }],
    ['unknown field', { ...valid, admin: true }],
    ['not a date', { ...valid, deployedAt: 'yesterday' }],
    ['date in the future', { ...valid, deployedAt: new Date(Date.now() + 60 * MINUTE).toISOString() }],
    ['description over 1000 characters', { ...valid, description: 'x'.repeat(1001) }],
  ])('rejects %s with 400 and saves nothing', async (_name, body) => {
    const res = await request(app).post('/api/deployments').send(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(typeof res.body.requestId).toBe('string');
    expect(await Deployment.countDocuments()).toBe(0);
  });
});

describe('GET /api/deployments', () => {
  test('lists newest first, filters by exact service ignoring case, and paginates', async () => {
    await deploy('payments-api', new Date(Date.now() - 30 * MINUTE));
    await deploy('payments-api', new Date(Date.now() - 10 * MINUTE));
    await deploy('payments-api-v2', new Date(Date.now() - 5 * MINUTE));

    const all = await request(app).get('/api/deployments?limit=2');
    const filtered = await request(app).get('/api/deployments?service=PAYMENTS-API');

    expect(all.status).toBe(200);
    expect(all.body).toMatchObject({ total: 3, page: 1, limit: 2, totalPages: 2 });
    expect(all.body.items[0].service).toBe('payments-api-v2');
    expect(filtered.body.total).toBe(2);
    const times = filtered.body.items.map((d) => new Date(d.deployedAt).getTime());
    expect(times[0]).toBeGreaterThan(times[1]);
  });

  test('rejects a limit over 100', async () => {
    const res = await request(app).get('/api/deployments?limit=101');
    expect(res.status).toBe(400);
  });
});

describe('related deployments', () => {
  test('only the same service in the 60 minutes before the first alert, newest first', async () => {
    const firstAlertAt = new Date('2026-12-19T10:00:00Z');
    const at = (minutes) => new Date(firstAlertAt.getTime() + minutes * MINUTE);
    await deploy('payments-api', at(-60)); // exactly on the window edge: included
    await deploy('Payments-API', at(-5)); // different case: included
    await deploy('payments-api', at(-61)); // too early
    await deploy('payments-api', at(1)); // after the first alert
    await deploy('auth-service', at(-5)); // other service

    const related = await findRelatedDeployments('payments-api', firstAlertAt);

    expect(related.map((d) => d.deployedAt)).toEqual([at(-5), at(-60)]);
  });

  test('incident detail includes them', async () => {
    await deploy('payments-api', new Date(Date.now() - 10 * MINUTE));
    const alert = await request(app)
      .post('/api/alerts')
      .send({ service: 'payments-api', type: 'latency', severity: 'high', message: 'p99 > 2s' });

    const res = await request(app).get(`/api/incidents/${alert.body.incident._id}`);

    expect(res.status).toBe(200);
    expect(res.body.relatedDeployments).toHaveLength(1);
    expect(res.body.relatedDeployments[0].version).toBe('1.0.0');
  });
});
