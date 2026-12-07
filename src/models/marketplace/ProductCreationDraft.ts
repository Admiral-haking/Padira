import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const productCreationDraftSchema = new Schema(
  {
    source: {
      type: String,
      enum: ['local', 'digikala', 'json', 'manual', 'ai'],
      default: 'manual',
    },
    sourceProductId: { type: String, default: null, index: true },
    siteKey: { type: String, default: null, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    schemaVersion: { type: Number, default: 2 },
    capabilitySnapshots: { type: [Schema.Types.Mixed], default: [] },
    status: {
      type: String,
      enum: [
        'empty',
        'source_loaded',
        'normalized',
        'locally_valid',
        'destination_validated',
        'preview_ready',
        'awaiting_confirmation',
        'submitting',
        'reconciling',
        'verified',
        'partial',
        'pending_reconciliation',
        'failed',
        'blocked',
      ],
      default: 'source_loaded',
      index: true,
    },
    validationIssues: { type: [Schema.Types.Mixed], default: [] },
    contentApproval: { type: Schema.Types.Mixed, default: null },
    version: { type: Number, default: 1 },
    createdBy: { type: String, default: null },
    expiresAt: { type: Date, required: true },
  },
  { collection: 'product_creation_drafts', timestamps: true, strict: true },
);
productCreationDraftSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
productCreationDraftSchema.index({ sourceProductId: 1, createdAt: -1 });
productCreationDraftSchema.index({ siteKey: 1, createdBy: 1, updatedAt: -1 });
export type ProductCreationDraftDocument = InferSchemaType<typeof productCreationDraftSchema> & {
  _id: mongoose.Types.ObjectId;
};
const ProductCreationDraftModel =
  (mongoose.models.ProductCreationDraft as mongoose.Model<ProductCreationDraftDocument>) ||
  mongoose.model<ProductCreationDraftDocument>('ProductCreationDraft', productCreationDraftSchema);
export default ProductCreationDraftModel;
