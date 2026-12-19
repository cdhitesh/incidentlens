import { z } from 'zod';

// Allow a little clock difference between the sender and this server.
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

const shortText = z.string().trim().min(1).max(100);

export const createDeploymentSchema = z.strictObject({
  service: shortText,
  version: shortText,
  author: shortText,
  description: z.string().trim().max(1000).optional(),
  // ISO 8601 with a timezone, for example 2026-12-19T10:30:00Z. Missing means "now".
  deployedAt: z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value))
    .refine((date) => date.getTime() <= Date.now() + MAX_CLOCK_SKEW_MS, 'deployedAt cannot be in the future')
    .optional(),
});

export const listDeploymentsSchema = z.object({
  service: shortText.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
