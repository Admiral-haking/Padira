import { model, models, Schema, type InferSchemaType } from 'mongoose';

const snapshotSchema = new Schema(
  {
    variantId: { type: String, required: true },
    variant: { type: Schema.Types.Mixed, required: true },
    marketplaceSnapshots: { type: [Schema.Types.Mixed], default: [] },
  },
  { _id: false },
);
const schema = new Schema(
  {
    operationId: { type: String, required: true, unique: true, index: true },
    snapshots: { type: [snapshotSchema], default: [] },
    createdBy: { type: String },
    createdAt: { type: Date, default: () => new Date(), index: true },
    rolledBackAt: { type: Date },
  },
  { collection: 'bulk_variant_operations' },
);
export type BulkVariantOperationDocument = InferSchemaType<typeof schema> & {
  _id: import('mongoose').Types.ObjectId;
};
export default (models.BulkVariantOperation as import('mongoose').Model<BulkVariantOperationDocument>) ||
  model<BulkVariantOperationDocument>('BulkVariantOperation', schema);
