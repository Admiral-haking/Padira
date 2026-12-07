import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const productCreationOperationSchema = new Schema(
  {
    operationId: { type: String, required: true, unique: true, index: true },
    requestKey: { type: String, required: true, unique: true, index: true },
    draftId: { type: String, default: null, index: true },
    sourceProductId: { type: String, required: true, index: true },
    status: { type: String, required: true, index: true },
    summary: { type: Schema.Types.Mixed, default: {} },
    reconciliationState: { type: String, default: null, index: true },
    nextRetryAt: { type: Date, default: null, index: true },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    providerRequestId: { type: String, default: null, index: true },
    sourceVendorId: { type: String, default: null },
    sourceBranchId: { type: String, default: null },
  },
  { collection: 'product_creation_operations', timestamps: true, strict: true },
);
productCreationOperationSchema.index({ status: 1, reconciliationState: 1, nextRetryAt: 1 });
export type ProductCreationOperationDocument = InferSchemaType<
  typeof productCreationOperationSchema
> & { _id: mongoose.Types.ObjectId };
const ProductCreationOperationModel =
  (mongoose.models.ProductCreationOperation as mongoose.Model<ProductCreationOperationDocument>) ||
  mongoose.model<ProductCreationOperationDocument>(
    'ProductCreationOperation',
    productCreationOperationSchema,
  );
export default ProductCreationOperationModel;
