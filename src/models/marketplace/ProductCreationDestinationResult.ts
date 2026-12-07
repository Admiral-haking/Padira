import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const productCreationDestinationResultSchema = new Schema(
  {
    operationId: { type: String, required: true, index: true },
    platform: { type: String, required: true },
    vendorId: { type: String, required: true },
    categoryId: { type: String, required: true },
    targetProductId: { type: String, default: null },
    targetVariantId: { type: String, default: null },
    supplierCode: { type: String, required: true },
    expected: { type: Schema.Types.Mixed, default: {} },
    observed: { type: Schema.Types.Mixed, default: null },
    readbackVerified: { type: Boolean, default: false },
    status: { type: String, required: true, index: true },
    failureCategory: { type: String, default: null },
    retryCount: { type: Number, default: 0 },
    reconciliationState: { type: String, default: null, index: true },
    reconcileJobId: { type: String, default: null },
    nextRetryAt: { type: Date, default: null, index: true },
    lastProviderResponseRedacted: { type: Schema.Types.Mixed, default: null },
    providerRequestId: { type: String, default: null, index: true },
    platformVendorId: { type: String, default: null },
  },
  { collection: 'product_creation_destination_results', timestamps: true, strict: true },
);
productCreationDestinationResultSchema.index(
  { operationId: 1, platform: 1, vendorId: 1, supplierCode: 1 },
  { unique: true },
);
productCreationDestinationResultSchema.index({ operationId: 1, supplierCode: 1 });
productCreationDestinationResultSchema.index({ platform: 1, vendorId: 1, targetVariantId: 1 });
productCreationDestinationResultSchema.index({ status: 1, reconciliationState: 1, nextRetryAt: 1 });
export type ProductCreationDestinationResultDocument = InferSchemaType<
  typeof productCreationDestinationResultSchema
> & { _id: mongoose.Types.ObjectId };
const ProductCreationDestinationResultModel =
  (mongoose.models
    .ProductCreationDestinationResult as mongoose.Model<ProductCreationDestinationResultDocument>) ||
  mongoose.model<ProductCreationDestinationResultDocument>(
    'ProductCreationDestinationResult',
    productCreationDestinationResultSchema,
  );
export default ProductCreationDestinationResultModel;
