import { z } from 'zod';
import { ANALYSIS_DECISIONS, SEVERITIES, STATUSES } from '../constants.js';

export const incidentIdSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid incident id'),
});

export const listIncidentsSchema = z.object({
  status: z.enum(STATUSES).optional(),
  severity: z.enum(SEVERITIES).optional(),
  service: z.string().trim().min(1).max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateStatusSchema = z.strictObject({
  status: z.enum(STATUSES),
});

export const addNoteSchema = z.strictObject({
  text: z.string().trim().min(1).max(1000),
});

export const decideAnalysisSchema = z.strictObject({
  decision: z.enum(ANALYSIS_DECISIONS),
});
