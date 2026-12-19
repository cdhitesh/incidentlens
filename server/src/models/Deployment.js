import mongoose from 'mongoose';

// Compare service names without caring about upper/lower case ("Payments-API" = "payments-api").
export const SERVICE_COLLATION = { locale: 'en', strength: 2 };

const deploymentSchema = new mongoose.Schema(
  {
    service: { type: String, required: true, trim: true },
    version: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true },
    description: { type: String, trim: true, maxlength: 1000 },
    deployedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// Deployments of one service, newest first (service filter and related deployments).
// The index uses the same collation as those queries, otherwise MongoDB cannot use it.
deploymentSchema.index({ service: 1, deployedAt: -1 }, { collation: SERVICE_COLLATION });
// Deployment list without a filter, newest first.
deploymentSchema.index({ deployedAt: -1 });

export const Deployment = mongoose.model('Deployment', deploymentSchema);
