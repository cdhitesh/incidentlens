import request from 'supertest';
import { createApp } from '../src/app.js';
import { Alert } from '../src/models/Alert.js';
import { Incident } from '../src/models/Incident.js';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/db.js';

const app = createApp();

beforeAll(startTestDb);
afterEach(clearTestDb);
afterAll(stopTestDb);

const baseAlert = { service: 'payments-api', type: 'high_latency', severity: 'medium', message: 'p95 latency above 2s' };

function sendAlert(overrides = {}) {
  return request(app).post('/api/alerts').send({ ...baseAlert, ...overrides });
}

describe('POST /api/alerts', () => {
  test('first alert creates a new open incident', async () => {
    const res = await sendAlert();

    expect(res.status).toBe(201);
    expect(res.body.isNewIncident).toBe(true);
    expect(res.body.incident).toMatchObject({
      title: 'payments-api: high_latency',
      fingerprint: 'payments-api:high_latency',
      status: 'open',
      isOpen: true,
      alertCount: 1,
      severity: 'medium',
    });
    expect(res.body.incident.timeline.map((e) => e.type)).toEqual(['created', 'alert']);
    expect(res.body.alert.incident).toBe(res.body.incident._id);
  });

  test('duplicate alert attaches to the same incident', async () => {
    const first = await sendAlert();
    const second = await sendAlert();

    expect(second.body.isNewIncident).toBe(false);
    expect(second.body.incident._id).toBe(first.body.incident._id);
    expect(second.body.incident.alertCount).toBe(2);
    expect(await Incident.countDocuments()).toBe(1);
    expect(await Alert.countDocuments()).toBe(2);
  });

  test('fingerprint ignores case and extra spaces', async () => {
    const first = await sendAlert();
    const second = await sendAlert({ service: '  Payments-API ', type: 'HIGH_LATENCY' });

    expect(second.body.incident._id).toBe(first.body.incident._id);
  });

  test('a different type creates a separate incident', async () => {
    await sendAlert();
    const other = await sendAlert({ type: 'error_rate' });

    expect(other.body.isNewIncident).toBe(true);
    expect(await Incident.countDocuments()).toBe(2);
  });

  test('keeps the highest severity and never lowers it', async () => {
    await sendAlert({ severity: 'medium' });
    const raised = await sendAlert({ severity: 'critical' });
    const lowAgain = await sendAlert({ severity: 'low' });

    expect(raised.body.incident.severity).toBe('critical');
    expect(lowAgain.body.incident.severity).toBe('critical');
  });

  test('simultaneous duplicates end up in exactly one incident', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => sendAlert()));

    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(await Incident.countDocuments()).toBe(1);
    expect(await Alert.countDocuments()).toBe(10);
    const incident = await Incident.findOne().lean();
    expect(incident.alertCount).toBe(10);
  });

  test('invalid input returns 400 with details and saves nothing', async () => {
    const res = await request(app).post('/api/alerts').send({ service: '', severity: 'huge' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['service', 'type', 'severity', 'message']));
    expect(await Incident.countDocuments()).toBe(0);
  });

  test('unknown fields are rejected', async () => {
    const res = await sendAlert({ receivedAt: '2020-01-01' });
    expect(res.status).toBe(400);
  });

  test('a new alert after resolve creates a new incident', async () => {
    const first = await sendAlert();
    const id = first.body.incident._id;
    await request(app).patch(`/api/incidents/${id}/status`).send({ status: 'investigating' }).expect(200);
    await request(app).patch(`/api/incidents/${id}/status`).send({ status: 'resolved' }).expect(200);

    const next = await sendAlert();

    expect(next.body.isNewIncident).toBe(true);
    expect(next.body.incident._id).not.toBe(id);
    const old = await Incident.findById(id).lean();
    expect(old.isOpen).toBe(false);
    expect(old.alertCount).toBe(1);
  });
});
