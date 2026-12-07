import { Schema, model, models, type HydratedDocument, type Model, Types } from 'mongoose';

/**
 * One bulk SMS send to a walk-in audience — a festival announcement, a
 * win-back message, a welcome to first-timers.
 *
 * Persisted rather than fire-and-forget for three reasons: a campaign costs real
 * money and the shop needs a record of what went out and to whom; a partial
 * failure has to be visible afterwards, not just in a toast that has gone; and
 * the exact message is worth keeping, because "what did we send last Nowruz?"
 * is the first question asked when writing the next one.
 */
export interface SmsCampaignSchema {
  /** Free-text name the operator recognises, e.g. «جشنوارهٔ نوروز». */
  title: string;
  /** Exactly what was sent — stored verbatim, never regenerated from a template. */
  message: string;
  /** Which audience it targeted (see services/crm/walk-in-segments.ts). */
  segment: string;
  /** Recency boundary used, when the segment depends on one. */
  recencyDays?: number;
  /** Site that ran the campaign — the two stores share this database. */
  siteKey: string;
  status: 'scheduled' | 'sending' | 'completed' | 'failed' | 'cancelled';
  scheduledAt?: Date;
  /** Numbers resolved from the segment at send time. */
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  /** Admin who pressed send, for accountability on an outbound spend. */
  createdByUserId?: Types.ObjectId;
  error?: string;
  startedAt: Date;
  finishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type SmsCampaignDocument = HydratedDocument<SmsCampaignSchema>;

const smsCampaignSchema = new Schema<SmsCampaignSchema>(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    segment: { type: String, required: true, trim: true },
    recencyDays: { type: Number, min: 1 },
    siteKey: { type: String, required: true, index: true },
    status: {
      type: String,
      required: true,
      enum: ['scheduled', 'sending', 'completed', 'failed', 'cancelled'],
      default: 'sending',
    },
    recipientCount: { type: Number, required: true, default: 0, min: 0 },
    sentCount: { type: Number, required: true, default: 0, min: 0 },
    failedCount: { type: Number, required: true, default: 0, min: 0 },
    createdByUserId: { type: Schema.Types.ObjectId },
    error: { type: String, trim: true },
    startedAt: { type: Date, required: true, default: Date.now },
    scheduledAt: { type: Date, index: true },
    finishedAt: { type: Date },
  },
  { timestamps: true, collection: 'sms_campaigns' },
);

// The history list is always "this site, newest first".
smsCampaignSchema.index({ siteKey: 1, createdAt: -1 });

const SmsCampaignModel: Model<SmsCampaignSchema> =
  models.SmsCampaign || model<SmsCampaignSchema>('SmsCampaign', smsCampaignSchema);

export default SmsCampaignModel;
