import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'variant_sync_payloads';

/**
 * What we last pushed to each marketplace row, per variant. The marketplace
 * variant documents record what a channel currently *reports*; nothing recorded
 * what the site last *sent*, so a drifted row could not be attributed — was the
 * push rejected, or did the channel change the number afterwards?
 */
const outboundSchema = new Schema(
  {
    at: { type: Date, required: true },
    /** Value actually handed to the channel API (post reservation/rounding math). */
    stock: { type: Number },
    price: { type: Number },
    /** Sellable quantity the site held at push time, before channel-specific math. */
    siteQuantity: { type: Number },
    status: { type: String, enum: ['succeeded', 'pending', 'failed'], required: true },
    operationState: {
      type: String,
      enum: [
        'queued',
        'pending_confirmation',
        'pending_reconciliation',
        'confirmed',
        'verified',
        'partial',
        'failed',
      ],
      default: 'pending_confirmation',
    },
    observedStock: { type: Number, min: 0 },
    observedPrice: { type: Number, min: 0 },
    error: { type: String },
  },
  { _id: false },
);

const variantSyncPayloadSchema = new Schema(
  {
    variantId: { type: Schema.Types.ObjectId, required: true, index: true },
    service: { type: String, required: true, enum: ['dgk', 'bsl', 'snp'] },
    vendorId: { type: String, required: true, trim: true },
    barcode: { type: String, trim: true },
    lastOutbound: { type: outboundSchema },
    verificationStatus: {
      type: String,
      enum: ['queued', 'pending', 'verified', 'partial', 'failed'],
      default: 'pending',
      index: true,
    },
    /** Durable per-marketplace operation state; never shared with another vendor. */
    operationState: {
      type: String,
      enum: [
        'queued',
        'pending_confirmation',
        'pending_reconciliation',
        'confirmed',
        'verified',
        'partial',
        'failed',
      ],
      default: 'pending_confirmation',
      index: true,
    },
    expectedStock: { type: Number, min: 0 },
    observedStock: { type: Number, min: 0 },
    observedPrice: { type: Number, min: 0 },
    lastVerifiedAt: { type: Date },
    lastSuccessAt: { type: Date },
    lastFailureAt: { type: Date },
    successCount: { type: Number, default: 0, min: 0 },
    failureCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, collection: COLLECTION },
);

variantSyncPayloadSchema.index(
  { variantId: 1, service: 1, vendorId: 1 },
  { unique: true, name: 'variant_service_vendor' },
);

export type VariantSyncPayloadDocument = InferSchemaType<typeof variantSyncPayloadSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const VariantSyncPayloadModel =
  (mongoose.models.VariantSyncPayload as mongoose.Model<VariantSyncPayloadDocument>) ||
  mongoose.model<VariantSyncPayloadDocument>(
    'VariantSyncPayload',
    variantSyncPayloadSchema,
    COLLECTION,
  );
