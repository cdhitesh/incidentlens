import { Alert } from '../models/Alert.js';
import { Incident } from '../models/Incident.js';
import { NEXT_STATUS } from '../constants.js';
import { AppError } from '../utils/AppError.js';
import { findRelatedDeployments } from './deployment.service.js';

const DETAIL_ALERT_LIMIT = 50;

// User text goes into a RegExp, so special characters must be escaped (prevents regex injection).
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function notFound() {
  return new AppError(404, 'INCIDENT_NOT_FOUND', 'Incident not found');
}

export async function listIncidents({ status, severity, service, page, limit }) {
  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (service) filter.service = { $regex: escapeRegex(service), $options: 'i' };

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .select('-timeline')
      .sort({ lastAlertAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Incident.countDocuments(filter),
  ]);

  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function getIncidentById(id) {
  const incident = await Incident.findById(id).lean();
  if (!incident) throw notFound();

  // Both queries only need the incident, so they run at the same time.
  const [alerts, relatedDeployments] = await Promise.all([
    Alert.find({ incident: id }).sort({ receivedAt: -1, _id: -1 }).limit(DETAIL_ALERT_LIMIT).lean(),
    findRelatedDeployments(incident.service, incident.firstAlertAt),
  ]);

  return { ...incident, alerts, relatedDeployments };
}

export async function updateStatus(id, status) {
  const incident = await Incident.findById(id).select('status').lean();
  if (!incident) throw notFound();

  const from = incident.status;
  if (NEXT_STATUS[from] !== status) {
    throw new AppError(409, 'INVALID_STATUS_TRANSITION', `Cannot change status from ${from} to ${status}`);
  }

  const now = new Date();
  const set = { status };
  if (status === 'investigating') set.investigatingAt = now;
  if (status === 'resolved') Object.assign(set, { resolvedAt: now, isOpen: false });

  // "status: from" in the filter: if another request changed the status in between, nothing is updated.
  const updated = await Incident.findOneAndUpdate(
    { _id: id, status: from },
    { $set: set, $push: { timeline: { type: 'status', message: `Status changed from ${from} to ${status}`, at: now } } },
    { returnDocument: 'after' },
  ).lean();
  if (!updated) throw new AppError(409, 'STATUS_CONFLICT', 'Incident status was changed by another request');

  return updated;
}

export async function addNote(id, text) {
  const updated = await Incident.findByIdAndUpdate(
    id,
    { $push: { timeline: { type: 'note', message: text, at: new Date() } } },
    { returnDocument: 'after' },
  ).lean();
  if (!updated) throw notFound();

  return updated;
}
