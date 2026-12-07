import { model, models, Schema, type InferSchemaType } from 'mongoose';

const schema = new Schema(
  {
    vendorId: { type: String, required: true, trim: true, index: true },
    orderId: { type: Number, required: true, index: true },
    activeOrderItemId: { type: Number, required: true },
    shipmentId: { type: Number },
    variantId: { type: Number },
    status: {
      type: String,
      enum: ['pending', 'resolved', 'ambiguous', 'failed'],
      default: 'pending',
      index: true,
    },
    attempts: { type: Number, default: 0, min: 0 },
    lastError: { type: String, trim: true },
    lastAttemptAt: { type: Date },
    resolvedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);
schema.index(
  { vendorId: 1, orderId: 1, activeOrderItemId: 1 },
  { unique: true, name: 'dgk_sbs_reconcile_identity' },
);
schema.index({ status: 1, lastAttemptAt: 1 });
export type SbsOrderLineReconciliationDocument = InferSchemaType<typeof schema> & {
  _id: import('mongoose').Types.ObjectId;
};
export const SbsOrderLineReconciliationModel =
  (models.SbsOrderLineReconciliation as import('mongoose').Model<SbsOrderLineReconciliationDocument>) ||
  model<SbsOrderLineReconciliationDocument>('SbsOrderLineReconciliation', schema);
