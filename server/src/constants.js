// Ordered from lowest to highest, so the array index is the rank.
export const SEVERITIES = ['low', 'medium', 'high', 'critical'];

export const STATUSES = ['open', 'investigating', 'resolved'];

// The only allowed move from each status.
export const NEXT_STATUS = { open: 'investigating', investigating: 'resolved' };

export const CONFIDENCE_LEVELS = ['low', 'medium', 'high'];

export const ANALYSIS_DECISIONS = ['accepted', 'rejected'];
