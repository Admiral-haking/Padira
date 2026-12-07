import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'marketplace_stock_push_jobs';

const marketplaceStockPushJobSchema = new Schema(
  {
    variantId: { type: Schema.Types.ObjectId, required: true, unique: true, index: true },
    barcode: { type: String, trim: true },
    stock: { type: Number, required: true, min: 0 },
    version: { type: Number, required: true, default: 0, min: 0 },
    /** Hash of the desired state currently represented by `version`. */
    desiredFingerprint: { type: String, trim: true, index: true },
    /** Backoff gate for transient/read-back-pending attempts. */
    nextAttemptAt: { type: Date, index: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'processing', 'applied', 'failed', 'quarantined'],
      default: 'pending',
      index: true,
    },
    lockedUntil: { type: Date, index: true },
    lockOwner: { type: String, trim: true },
    attemptCount: { type: Number, required: true, default: 0, min: 0 },
    lastAttemptAt: { type: Date },
    lastAppliedAt: { type: Date },
    lastAppliedVersion: { type: Number, min: 0 },
    // The quantity the marketplaces last actually accepted. Without it a failed
    // push is just "a failure"; with it we can tell the dangerous kind (we tried
    // to LOWER the listing and could not) from the harmless kind (we tried to
    // raise it), which is what `findStuckStockDecreases` keys off.
    lastAppliedStock: { type: Number, min: 0 },
    lastSummary: { type: Schema.Types.Mixed },
    errorMessages: { type: [String], default: [] },
  },
  { timestamps: true, collection: COLLECTION },
);

marketplaceStockPushJobSchema.index(
  { status: 1, lockedUntil: 1, updatedAt: 1 },
  { name: 'status_lockedUntil_updatedAt' },
);
marketplaceStockPushJobSchema.index(
  { status: 1, nextAttemptAt: 1, lockedUntil: 1, updatedAt: 1 },
  { name: 'status_nextAttemptAt_lockedUntil_updatedAt' },
);

export type MarketplaceStockPushJob = InferSchemaType<typeof marketplaceStockPushJobSchema>;
export type MarketplaceStockPushJobDocument = mongoose.HydratedDocument<MarketplaceStockPushJob>;

const MarketplaceStockPushJobModel: mongoose.Model<MarketplaceStockPushJob> =
  (mongoose.models.MarketplaceStockPushJob as mongoose.Model<MarketplaceStockPushJob>) ||
  mongoose.model<MarketplaceStockPushJob>('MarketplaceStockPushJob', marketplaceStockPushJobSchema);

let indexesReady: Promise<void> | undefined;

export function ensureMarketplaceStockPushJobIndexes(): Promise<void> {
  if (!indexesReady) {
    indexesReady = Promise.all([
      MarketplaceStockPushJobModel.collection.createIndex(
        { variantId: 1 },
        { unique: true, name: 'variantId_1' },
      ),
      MarketplaceStockPushJobModel.collection.createIndex(
        { status: 1, lockedUntil: 1, updatedAt: 1 },
        { name: 'status_lockedUntil_updatedAt' },
      ),
      MarketplaceStockPushJobModel.collection.createIndex(
        { status: 1, nextAttemptAt: 1, lockedUntil: 1, updatedAt: 1 },
        { name: 'status_nextAttemptAt_lockedUntil_updatedAt' },
      ),
    ])
      .then(() => undefined)
      .catch((error) => {
        indexesReady = undefined;
        throw error;
      });
  }
  return indexesReady;
}

export default MarketplaceStockPushJobModel;
