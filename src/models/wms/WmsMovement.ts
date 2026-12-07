import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export type WmsMovementType = 'receipt' | 'shipment' | 'adjustment' | 'rollback';
export type WmsMovementContext =
  | 'standalone'
  | 'transfer'
  | 'reservation-shipment'
  | 'workflow'
  | 'rollback'
  /**
   * A sale consuming bin stock (or a cancellation putting it back). The order
   * ledger owns the sellable quantity for these; this movement only moves the
   * physical bin so the two stay in parity.
   */
  | 'order-fulfilment';

const COLLECTION = 'wmsmovements';

const wmsMovementSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['receipt', 'shipment', 'adjustment', 'rollback'],
      index: true,
    },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, required: true, index: true },
    barcode: { type: String, trim: true, index: true },
    sku: { type: String, trim: true },
    quantityDelta: { type: Number, required: true },
    quantityBefore: { type: Number, required: true, min: 0 },
    quantityAfter: { type: Number, required: true, min: 0 },
    warehouseCode: { type: String, required: true, trim: true, default: 'MAIN', index: true },
    binCode: { type: String, required: true, trim: true },
    balanceStatus: {
      type: String,
      enum: ['available', 'reserved', 'blocked', 'damaged', 'qc-hold', 'in-transit'],
      required: true,
    },
    affectsVariantQuantity: { type: Boolean, required: true },
    context: {
      type: String,
      enum: [
        'standalone',
        'transfer',
        'reservation-shipment',
        'workflow',
        'rollback',
        'order-fulfilment',
      ],
      required: true,
      index: true,
    },
    lotNo: { type: String, trim: true },
    serialNo: { type: String, trim: true },
    ownerCode: { type: String, trim: true },
    batchNo: { type: String, trim: true },
    expiresAt: { type: Date },
    source: {
      type: String,
      enum: ['admin-panel', 'mobile-scan', 'sync-gateway', 'iot', 'api'],
      default: 'admin-panel',
      index: true,
    },
    idempotencyKey: { type: String, trim: true, unique: true, sparse: true },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, trim: true },
    rollbackOf: { type: Schema.Types.ObjectId, ref: 'WmsMovement' },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: COLLECTION },
);

wmsMovementSchema.index({ createdAt: -1 });
wmsMovementSchema.index({ variantId: 1, createdAt: -1 });
wmsMovementSchema.index({ barcode: 1, createdAt: -1 });
wmsMovementSchema.index({ binCode: 1, createdAt: -1 });
wmsMovementSchema.index({ type: 1, createdAt: -1 });
wmsMovementSchema.index({ rollbackOf: 1 }, { unique: true, sparse: true, name: 'rollbackOf_1' });
// Returning a cancelled order's units looks its consumptions up by reference.
wmsMovementSchema.index(
  { 'metadata.orderReference': 1, createdAt: -1 },
  { sparse: true, name: 'metadata_orderReference_1_createdAt_-1' },
);

export type WmsMovement = InferSchemaType<typeof wmsMovementSchema>;
export type WmsMovementDocument = mongoose.HydratedDocument<WmsMovement>;

const WmsMovementModel: mongoose.Model<WmsMovementDocument> =
  (mongoose.models.WmsMovement as mongoose.Model<WmsMovementDocument>) ||
  mongoose.model<WmsMovementDocument>('WmsMovement', wmsMovementSchema);

let indexesReady: Promise<void> | undefined;

/** Idempotency/rollback indexes are correctness constraints when autoIndex is off. */
export function ensureWmsMovementIndexes(): Promise<void> {
  if (!indexesReady) {
    indexesReady = Promise.all([
      WmsMovementModel.collection.createIndex(
        { idempotencyKey: 1 },
        { unique: true, sparse: true, name: 'idempotencyKey_1' },
      ),
      WmsMovementModel.collection.createIndex(
        { rollbackOf: 1 },
        { unique: true, sparse: true, name: 'rollbackOf_1' },
      ),
      WmsMovementModel.collection.createIndex(
        { variantId: 1, createdAt: -1 },
        { name: 'variantId_1_createdAt_-1' },
      ),
      WmsMovementModel.collection.createIndex(
        { 'metadata.orderReference': 1, createdAt: -1 },
        { sparse: true, name: 'metadata_orderReference_1_createdAt_-1' },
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

export default WmsMovementModel;
