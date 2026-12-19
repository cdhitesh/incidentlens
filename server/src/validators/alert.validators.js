import { z } from 'zod';
import { SEVERITIES } from '../constants.js';

export const createAlertSchema = z.strictObject({
  service: z.string().trim().min(1).max(100),
  type: z.string().trim().min(1).max(100),
  severity: z.enum(SEVERITIES),
  message: z.string().trim().min(1).max(1000),
});
