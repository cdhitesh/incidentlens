import { Incident } from '../models/Incident.js';
import { SEVERITIES } from '../constants.js';

const MS_PER_MINUTE = 60 * 1000;

function toMinutes(ms) {
  return ms == null ? null : Math.round((ms / MS_PER_MINUTE) * 10) / 10;
}

// One aggregation with two parts ($facet): unresolved counts by severity, and average times.
// $subtract gives null when investigatingAt/resolvedAt is null, and $avg skips nulls,
// so the averages only use incidents that really were acknowledged/resolved.
export async function getStats() {
  const [result] = await Incident.aggregate([
    {
      $facet: {
        unresolved: [{ $match: { isOpen: true } }, { $group: { _id: '$severity', count: { $sum: 1 } } }],
        times: [
          {
            $group: {
              _id: null,
              avgAcknowledgeMs: { $avg: { $subtract: ['$investigatingAt', '$firstAlertAt'] } },
              avgResolveMs: { $avg: { $subtract: ['$resolvedAt', '$firstAlertAt'] } },
            },
          },
        ],
      },
    },
  ]);

  const unresolvedBySeverity = Object.fromEntries(SEVERITIES.map((severity) => [severity, 0]));
  for (const { _id, count } of result.unresolved) unresolvedBySeverity[_id] = count;
  const times = result.times[0];

  return {
    unresolvedTotal: Object.values(unresolvedBySeverity).reduce((sum, count) => sum + count, 0),
    unresolvedBySeverity,
    avgMinutesToAcknowledge: toMinutes(times?.avgAcknowledgeMs),
    avgMinutesToResolve: toMinutes(times?.avgResolveMs),
  };
}
