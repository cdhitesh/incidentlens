import { Alert } from '../models/Alert.js';
import { Incident } from '../models/Incident.js';
import { SEVERITIES } from '../constants.js';

const DUPLICATE_KEY = 11000;

export function makeFingerprint(service, type) {
  return `${service.trim()}:${type.trim()}`.toLowerCase();
}

// Saves an alert and groups it into an unresolved incident with the same fingerprint.
export async function ingestAlert(input) {
  try {
    return await attachOrCreate(input);
  } catch (err) {
    // Two requests created the same incident at the same moment. The unique index let only
    // one win, so this retry finds that incident and attaches to it.
    if (err.code === DUPLICATE_KEY) return attachOrCreate(input);
    throw err;
  }
}

async function attachOrCreate({ service, type, severity, message }) {
  const now = new Date();
  const fingerprint = makeFingerprint(service, type);
  const alertEntry = { type: 'alert', message: `${severity} alert: ${message}`, at: now };

  // One atomic update: safe when many alerts arrive at once.
  let incident = await Incident.findOneAndUpdate(
    { fingerprint, isOpen: true },
    { $inc: { alertCount: 1 }, $set: { lastAlertAt: now }, $push: { timeline: alertEntry } },
    { returnDocument: 'after' },
  );
  const isNewIncident = !incident;

  if (incident) {
    // Raise severity only if the stored one is lower. The filter makes this safe under concurrency.
    const lower = SEVERITIES.slice(0, SEVERITIES.indexOf(severity));
    const raised = await Incident.findOneAndUpdate(
      { _id: incident._id, severity: { $in: lower } },
      { $set: { severity } },
      { returnDocument: 'after' },
    );
    incident = raised ?? incident;
  } else {
    incident = await Incident.create({
      title: `${service}: ${type}`,
      service,
      type,
      severity,
      fingerprint,
      firstAlertAt: now,
      lastAlertAt: now,
      timeline: [{ type: 'created', message: 'Incident opened', at: now }, alertEntry],
    });
  }

  const alert = await Alert.create({ service, type, severity, message, receivedAt: now, incident: incident._id });
  return { alert, incident, isNewIncident };
}
