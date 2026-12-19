// Fills the database with demo data: run "npm run seed".
// It DELETES all alerts, incidents and deployments first, so it refuses to run in production.
import mongoose from 'mongoose';
import { Alert } from '../src/models/Alert.js';
import { Incident } from '../src/models/Incident.js';
import { Deployment } from '../src/models/Deployment.js';
import { makeFingerprint } from '../src/services/alert.service.js';

if (process.env.NODE_ENV === 'production') {
  console.error('Refusing to seed: NODE_ENV is production.');
  process.exit(1);
}
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const MINUTE = 60 * 1000;
const now = Date.now();
const minutesAgo = (minutes) => new Date(now - minutes * MINUTE);

const deployments = [
  { service: 'payments-api', version: '2.4.0', author: 'asha', description: 'Switch card client to new SDK', minutesAgo: 40 },
  { service: 'payments-api', version: '2.3.9', author: 'asha', description: 'Logging changes', minutesAgo: 300 },
  { service: 'auth-service', version: '1.9.2', author: 'ravi', description: 'Rotate session signing keys', minutesAgo: 200 },
  { service: 'search-api', version: '3.1.0', author: 'meera', description: 'Upgrade search index', minutesAgo: 2900 },
];

// ackAfter / resolveAfter: minutes after the first alert (missing = not yet).
const incidents = [
  { service: 'payments-api', type: 'high-latency', severity: 'critical', message: 'p99 latency above 2s', startedMinutesAgo: 30, alerts: 6 },
  { service: 'auth-service', type: 'login-errors', severity: 'high', message: '401 rate above 5%', startedMinutesAgo: 185, alerts: 5, ackAfter: 8, resolveAfter: 45 },
  { service: 'orders-worker', type: 'queue-backlog', severity: 'medium', message: 'Queue depth above 10k', startedMinutesAgo: 90, alerts: 3, ackAfter: 12 },
  { service: 'search-api', type: '5xx-errors', severity: 'high', message: '5xx rate above 2%', startedMinutesAgo: 600, alerts: 4, ackAfter: 5, resolveAfter: 70 },
  { service: 'notifications', type: 'disk-usage', severity: 'low', message: 'Disk usage at 85%', startedMinutesAgo: 20, alerts: 1 },
  { service: 'checkout-web', type: 'js-errors', severity: 'medium', message: 'TypeError spike in checkout', startedMinutesAgo: 1500, alerts: 2, ackAfter: 30, resolveAfter: 180 },
];

async function seedIncident({ service, type, severity, message, startedMinutesAgo, alerts, ackAfter, resolveAfter }) {
  const firstAlertAt = minutesAgo(startedMinutesAgo);
  const later = (minutes) => (minutes == null ? null : new Date(firstAlertAt.getTime() + minutes * MINUTE));
  const alertTimes = Array.from({ length: alerts }, (_, i) => later(i * 2));
  const investigatingAt = later(ackAfter);
  const resolvedAt = later(resolveAfter);

  const timeline = [
    { type: 'created', message: 'Incident opened', at: firstAlertAt },
    ...alertTimes.map((at) => ({ type: 'alert', message: `${severity} alert: ${message}`, at })),
  ];
  if (investigatingAt) timeline.push({ type: 'status', message: 'Status changed from open to investigating', at: investigatingAt });
  if (resolvedAt) timeline.push({ type: 'status', message: 'Status changed from investigating to resolved', at: resolvedAt });
  timeline.sort((a, b) => a.at - b.at);

  const incident = await Incident.create({
    title: `${service}: ${type}`,
    service,
    type,
    severity,
    status: resolvedAt ? 'resolved' : investigatingAt ? 'investigating' : 'open',
    isOpen: !resolvedAt,
    fingerprint: makeFingerprint(service, type),
    alertCount: alerts,
    firstAlertAt,
    lastAlertAt: alertTimes.at(-1),
    investigatingAt,
    resolvedAt,
    timeline,
  });
  await Alert.insertMany(alertTimes.map((receivedAt) => ({ service, type, severity, message, receivedAt, incident: incident._id })));
}

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  await Promise.all([Alert.deleteMany({}), Incident.deleteMany({}), Deployment.deleteMany({})]);
  await mongoose.syncIndexes();

  await Deployment.insertMany(deployments.map(({ minutesAgo: m, ...d }) => ({ ...d, deployedAt: minutesAgo(m) })));
  for (const incident of incidents) await seedIncident(incident);

  console.log(`Seeded ${deployments.length} deployments and ${incidents.length} incidents.`);
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
