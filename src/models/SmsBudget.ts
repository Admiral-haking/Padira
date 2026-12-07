import { Schema, model, models, type Model } from 'mongoose';

/**
 * Global SMS send counters, one document per time bucket (hour / day). Used to
 * hard-cap total SMS spend so that SMS toll-fraud (flooding request-code across
 * many phone numbers) cannot run up an unbounded bill or exhaust the provider
 * credit — the backstop behind the per-IP and per-phone limits.
 */
export interface SmsBudgetSchema {
  bucket: string; // e.g. "h:2026-08-21T17" or "d:2026-08-21"
  count: number;
  expiresAt: Date; // TTL cleanup of stale buckets
  createdAt: Date;
  updatedAt: Date;
}

const smsBudgetSchema = new Schema<SmsBudgetSchema>(
  {
    bucket: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

smsBudgetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const SmsBudgetModel: Model<SmsBudgetSchema> =
  models.SmsBudget || model<SmsBudgetSchema>('SmsBudget', smsBudgetSchema);

export default SmsBudgetModel;
