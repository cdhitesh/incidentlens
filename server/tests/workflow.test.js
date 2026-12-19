import request from 'supertest';
import { createApp } from '../src/app.js';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/db.js';

const app = createApp();
const UNKNOWN_ID = '000000000000000000000000';

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

async function createIncident() {
  const res = await request(app).post('/api/alerts').send({ service: 'payments-api', type: 'latency', severity: 'high', message: 'slow' });
  return res.body.incident._id;
}

const setStatus = (id, status) => request(app).patch(`/api/incidents/${id}/status`).send({ status });
const addNote = (id, body) => request(app).post(`/api/incidents/${id}/notes`).send(body);

function expectError(res, status, code) {
  expect(res.status).toBe(status);
  expect(res.body.error.code).toBe(code);
  expect(typeof res.body.requestId).toBe('string');
}

describe('PATCH /api/incidents/:id/status', () => {
  test('open -> investigating sets investigatingAt and adds a timeline entry', async () => {
    const id = await createIncident();
    const res = await setStatus(id, 'investigating');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('investigating');
    expect(res.body.investigatingAt).toBeTruthy();
    expect(res.body.isOpen).toBe(true);
    expect(res.body.timeline.at(-1)).toMatchObject({ type: 'status', message: 'Status changed from open to investigating' });
  });

  test('investigating -> resolved sets resolvedAt and closes the incident', async () => {
    const id = await createIncident();
    await setStatus(id, 'investigating');
    const res = await setStatus(id, 'resolved');

    expect(res.status).toBe(200);
    expect(res.body.resolvedAt).toBeTruthy();
    expect(res.body.isOpen).toBe(false);
  });

  test.each([
    ['open -> resolved (skips a step)', [], 'resolved'],
    ['open -> open', [], 'open'],
    ['resolved -> investigating (going back)', ['investigating', 'resolved'], 'investigating'],
  ])('%s returns 409', async (_name, before, target) => {
    const id = await createIncident();
    for (const status of before) await setStatus(id, status);

    expectError(await setStatus(id, target), 409, 'INVALID_STATUS_TRANSITION');
  });

  test('two simultaneous identical changes: one wins, the other gets 409', async () => {
    const id = await createIncident();
    const results = await Promise.all([setStatus(id, 'investigating'), setStatus(id, 'investigating')]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const detail = await request(app).get(`/api/incidents/${id}`);
    expect(detail.body.timeline.filter((e) => e.type === 'status')).toHaveLength(1);
  });

  test('an unknown status value returns 400', async () => {
    const id = await createIncident();
    expectError(await setStatus(id, 'closed'), 400, 'VALIDATION_ERROR');
  });

  test('an unknown incident returns 404', async () => {
    expectError(await setStatus(UNKNOWN_ID, 'investigating'), 404, 'INCIDENT_NOT_FOUND');
  });
});

describe('POST /api/incidents/:id/notes', () => {
  test('adds a trimmed note to the end of the timeline', async () => {
    const id = await createIncident();
    const res = await addNote(id, { text: '  Rolled back to 2.3.9  ' });

    expect(res.status).toBe(201);
    expect(res.body.timeline.at(-1)).toMatchObject({ type: 'note', message: 'Rolled back to 2.3.9' });
  });

  test('accepts exactly 1000 characters and rejects 1001', async () => {
    const id = await createIncident();
    expect((await addNote(id, { text: 'x'.repeat(1000) })).status).toBe(201);
    expectError(await addNote(id, { text: 'x'.repeat(1001) }), 400, 'VALIDATION_ERROR');
  });

  test.each([
    ['an empty note', { text: '' }],
    ['only spaces', { text: '   ' }],
    ['an unknown field', { text: 'ok', author: 'me' }],
    ['a number instead of text', { text: 42 }],
  ])('rejects %s with 400', async (_name, body) => {
    const id = await createIncident();
    expectError(await addNote(id, body), 400, 'VALIDATION_ERROR');
  });

  test('an unknown incident returns 404', async () => {
    expectError(await addNote(UNKNOWN_ID, { text: 'hello' }), 404, 'INCIDENT_NOT_FOUND');
  });
});
