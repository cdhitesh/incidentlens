import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, stopTestDb } from './helpers/db.js';

const app = createApp();

beforeAll(startTestDb);
afterAll(stopTestDb);

describe('health and common errors', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  test('GET /api/ready returns 200 when the database is connected', async () => {
    const res = await request(app).get('/api/ready');
    expect(res.status).toBe(200);
  });

  test('unknown route returns 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: expect.any(String), details: null });
    expect(res.body.requestId).toEqual(expect.any(String));
  });

  test('reuses a safe X-Request-Id from the caller', async () => {
    const res = await request(app).get('/api/does-not-exist').set('X-Request-Id', 'test-123');
    expect(res.headers['x-request-id']).toBe('test-123');
    expect(res.body.requestId).toBe('test-123');
  });

  test('rejects a body larger than 100kb', async () => {
    const res = await request(app)
      .post('/api/alerts')
      .send({ service: 'api', type: 'cpu', severity: 'low', message: 'x'.repeat(110_000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  test('rejects broken JSON', async () => {
    const res = await request(app).post('/api/alerts').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
