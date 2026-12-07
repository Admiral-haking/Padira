import { Schema, model, models, type HydratedDocument, type Model } from 'mongoose';

/**
 * A phone number left by a walk-in customer at the in-store kiosk (see
 * /admin/kiosk). Kept separate from `users`: these people have not registered,
 * they only handed over a number at the counter.
 */
export interface WalkInVisitSchema {
  /** Normalised to 11 digits starting 09 — the format the SMS provider expects. */
  phone: string;
  /** Site the kiosk was serving, so پادیرا and پادیرا stay distinguishable. */
  siteKey: string;
  /** Whether the welcome SMS actually went out (provider may be down/unconfigured). */
  smsSent: boolean;
  /** Customer explicitly permitted promotional/informational SMS at the kiosk. */
  marketingConsent: boolean;
  /** How many times this number has been entered — repeat visitors are useful signal. */
  visitCount: number;
  lastVisitAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type WalkInVisitDocument = HydratedDocument<WalkInVisitSchema>;

const walkInVisitSchema = new Schema<WalkInVisitSchema>(
  {
    phone: { type: String, required: true, trim: true },
    siteKey: { type: String, required: true, index: true },
    smsSent: { type: Boolean, default: false },
    marketingConsent: { type: Boolean, default: false },
    visitCount: { type: Number, default: 1, min: 1 },
    lastVisitAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'walk_in_visits' },
);

// One record per number per site; repeat entries bump visitCount instead.
walkInVisitSchema.index({ phone: 1, siteKey: 1 }, { unique: true });
walkInVisitSchema.index({ lastVisitAt: -1 });

const WalkInVisitModel: Model<WalkInVisitSchema> =
  models.WalkInVisit || model<WalkInVisitSchema>('WalkInVisit', walkInVisitSchema);

export default WalkInVisitModel;
