import mongoose from 'mongoose';
import { SEVERITIES } from '../constants.js';

const alertSchema = new mongoose.Schema(
  {
    service: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    severity: { type: String, enum: SEVERITIES, required: true },
    message: { type: String, required: true, trim: true },
    receivedAt: { type: Date, required: true },
    incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true },
  },
  { timestamps: true },
);

// Incident detail loads the newest alerts of one incident.
alertSchema.index({ incident: 1, receivedAt: -1 });

export const Alert = mongoose.model('Alert', alertSchema);
