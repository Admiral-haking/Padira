import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'customer_visit_events';

const customerVisitEventSchema = new Schema(
  {
    sessionId: { type: String, required: true, trim: true, index: true },
    visitorId: { type: String, required: true, trim: true, index: true },
    userId: { type: Schema.Types.ObjectId, index: true },
    eventType: {
      type: String,
      enum: ['pageview', 'heartbeat'],
      required: true,
      index: true,
    },
    path: { type: String, required: true, trim: true, index: true },
    title: { type: String, trim: true },
    referrer: { type: String, trim: true, index: true },
    landingPath: { type: String, trim: true },
    source: { type: String, trim: true, index: true },
    medium: { type: String, trim: true },
    campaign: { type: String, trim: true },
    durationMs: { type: Number, min: 0, default: 0 },
    pageSequence: { type: Number, min: 1, default: 1 },
    device: { type: String, enum: ['mobile', 'tablet', 'desktop', 'unknown'], default: 'unknown' },
    viewport: {
      width: { type: Number, min: 0 },
      height: { type: Number, min: 0 },
    },
    ipHash: { type: String, trim: true, index: true },
    userAgent: { type: String, trim: true },
  },
  { timestamps: true },
);

customerVisitEventSchema.index({ createdAt: -1 });
customerVisitEventSchema.index({ sessionId: 1, createdAt: 1 });
customerVisitEventSchema.index({ visitorId: 1, createdAt: -1 });
customerVisitEventSchema.index({ path: 1, createdAt: -1 });
customerVisitEventSchema.index({ source: 1, createdAt: -1 });
customerVisitEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

export type CustomerVisitEventDocument = InferSchemaType<typeof customerVisitEventSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const CustomerVisitEventModel =
  (mongoose.models.CustomerVisitEvent as mongoose.Model<CustomerVisitEventDocument>) ||
  mongoose.model<CustomerVisitEventDocument>(
    'CustomerVisitEvent',
    customerVisitEventSchema,
    COLLECTION,
  );

let customerVisitEventIndexPromise: Promise<void> | null = null;

export function ensureCustomerVisitEventIndexes(): Promise<void> {
  customerVisitEventIndexPromise ??= Promise.all([
    CustomerVisitEventModel.collection.createIndex({ createdAt: -1 }),
    CustomerVisitEventModel.collection.createIndex({ sessionId: 1, createdAt: 1 }),
    CustomerVisitEventModel.collection.createIndex({ visitorId: 1, createdAt: -1 }),
    CustomerVisitEventModel.collection.createIndex({ path: 1, createdAt: -1 }),
    CustomerVisitEventModel.collection.createIndex({ source: 1, createdAt: -1 }),
    CustomerVisitEventModel.collection.createIndex(
      { createdAt: 1 },
      { expireAfterSeconds: 60 * 60 * 24 * 180 },
    ),
  ])
    .then(() => undefined)
    .catch((error) => {
      customerVisitEventIndexPromise = null;
      console.error('[customer-visit-event] index ensure failed', error);
    });
  return customerVisitEventIndexPromise;
}
