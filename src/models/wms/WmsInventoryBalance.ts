import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'wmsinventorybalances';

const wmsInventoryBalanceSchema = new Schema(
  {
    warehouseCode: { type: String, required: true, trim: true, default: 'MAIN', index: true },
    binCode: { type: String, required: true, trim: true, index: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, required: true, index: true },
    sku: { type: String, trim: true, index: true },
    barcode: { type: String, trim: true, index: true },
    lotNo: { type: String, trim: true, index: true },
    serialNo: { type: String, trim: true, index: true },
    ownerCode: { type: String, trim: true, default: 'OWN', index: true },
    expiresAt: { type: Date, index: true },
    status: {
      type: String,
      enum: ['available', 'reserved', 'blocked', 'damaged', 'qc-hold', 'in-transit'],
      default: 'available',
      index: true,
    },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    reservedQuantity: { type: Number, required: true, min: 0, default: 0 },
    weightKg: { type: Number, min: 0 },
    volumeM3: { type: Number, min: 0 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: COLLECTION },
);

wmsInventoryBalanceSchema.index(
  {
    warehouseCode: 1,
    binCode: 1,
    variantId: 1,
    lotNo: 1,
    serialNo: 1,
    ownerCode: 1,
    status: 1,
  },
  {
    unique: true,
    sparse: true,
    name: 'warehouseCode_1_binCode_1_variantId_1_lotNo_1_serialNo_1_ownerCode_1_status_1',
  },
);

export type WmsInventoryBalance = InferSchemaType<typeof wmsInventoryBalanceSchema>;
export type WmsInventoryBalanceDocument = mongoose.HydratedDocument<WmsInventoryBalance>;

const WmsInventoryBalanceModel: mongoose.Model<WmsInventoryBalanceDocument> =
  (mongoose.models.WmsInventoryBalance as mongoose.Model<WmsInventoryBalanceDocument>) ||
  mongoose.model<WmsInventoryBalanceDocument>('WmsInventoryBalance', wmsInventoryBalanceSchema);

let indexesReady: Promise<void> | undefined;

/** The identity index prevents concurrent upserts from creating duplicate balances. */
export function ensureWmsInventoryBalanceIndexes(): Promise<void> {
  if (!indexesReady) {
    indexesReady = WmsInventoryBalanceModel.collection
      .createIndex(
        {
          warehouseCode: 1,
          binCode: 1,
          variantId: 1,
          lotNo: 1,
          serialNo: 1,
          ownerCode: 1,
          status: 1,
        },
        {
          unique: true,
          sparse: true,
          name: 'warehouseCode_1_binCode_1_variantId_1_lotNo_1_serialNo_1_ownerCode_1_status_1',
        },
      )
      .then(() => undefined)
      .catch((error) => {
        indexesReady = undefined;
        throw error;
      });
  }
  return indexesReady;
}

export default WmsInventoryBalanceModel;
