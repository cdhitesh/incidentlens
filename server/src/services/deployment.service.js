import { Deployment, SERVICE_COLLATION } from '../models/Deployment.js';

// A deployment up to 60 minutes before an incident's first alert is a likely cause.
const RELATED_WINDOW_MS = 60 * 60 * 1000;
const RELATED_LIMIT = 10;

export async function createDeployment(input) {
  const deployment = await Deployment.create({ ...input, deployedAt: input.deployedAt ?? new Date() });
  return deployment.toObject();
}

export async function listDeployments({ service, page, limit }) {
  const filter = service ? { service } : {};

  const [items, total] = await Promise.all([
    Deployment.find(filter)
      .collation(SERVICE_COLLATION)
      .sort({ deployedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Deployment.countDocuments(filter).collation(SERVICE_COLLATION),
  ]);

  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

// Same service (case-insensitive), deployed in the 60 minutes before firstAlertAt, newest first.
export function findRelatedDeployments(service, firstAlertAt) {
  const windowStart = new Date(firstAlertAt.getTime() - RELATED_WINDOW_MS);

  return Deployment.find({ service, deployedAt: { $gte: windowStart, $lte: firstAlertAt } })
    .collation(SERVICE_COLLATION)
    .sort({ deployedAt: -1, _id: -1 })
    .limit(RELATED_LIMIT)
    .lean();
}
