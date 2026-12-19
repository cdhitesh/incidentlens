import mongoose from 'mongoose';
import { CONFIDENCE_LEVELS, SEVERITIES, STATUSES } from '../constants.js';

const timelineEntrySchema = new mongoose.Schema({
  type: { type: String, enum: ['created', 'alert', 'status', 'note', 'analysis'], required: true },
  message: { type: String, required: true },
  at: { type: Date, required: true },
});

// The latest root-cause suggestion. A new analysis replaces the old one.
const analysisSchema = new mongoose.Schema(
  {
    source: { type: String, enum: ['ai', 'rule'], required: true },
    likelyCause: { type: String, required: true },
    confidence: { type: String, enum: CONFIDENCE_LEVELS, required: true },
    evidenceIds: [String],
    suggestedSteps: [String],
    // Why the rule-based answer was used instead of the AI (null when source is "ai").
    fallbackReason: { type: String, default: null },
    decision: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
    createdAt: { type: Date, required: true },
    decidedAt: { type: Date, default: null },
  },
  { _id: false },
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    service: { type: String, required: true },
    type: { type: String, required: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    isOpen: { type: Boolean, default: true },
    fingerprint: { type: String, required: true },
    alertCount: { type: Number, default: 1 },
    firstAlertAt: { type: Date, required: true },
    lastAlertAt: { type: Date, required: true },
    investigatingAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    timeline: [timelineEntrySchema],
    analysis: { type: analysisSchema, default: null },
  },
  { timestamps: true },
);

// At most ONE unresolved incident per fingerprint. Resolved incidents are not in the index,
// so the same fingerprint can have many old resolved incidents.
incidentSchema.index({ fingerprint: 1 }, { unique: true, partialFilterExpression: { isOpen: true } });
// Incident list: filter by status, newest activity first.
incidentSchema.index({ status: 1, lastAlertAt: -1 });

export const Incident = mongoose.model('Incident', incidentSchema);
