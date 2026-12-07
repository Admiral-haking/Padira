import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'wmsreservations';

const allocationSchema = new Schema(
  {
    balanceId: { type: Schema.Types.ObjectId, ref: 'WmsInventoryBalance', required: true },
    binCode: { type: String, required: true, trim: true },
    lotNo: { type: String, trim: true },
    serialNo: { type: String, trim: true },
    ownerCode: { type: String, trim: true, default: 'OWN' },
    take: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date },
  },
  { _id: false },
);

const wmsReservationSchema = new Schema(
  {
    variantId: { type: Schema.Types.ObjectId, required: true, index: true },
    warehouseCode: { type: String, required: true, trim: true, default: 'MAIN', index: true },
    quantity: { type: Number, required: true, min: 0 },
    allocations: { type: [allocationSchema], required: true, default: [] },
    status: {
      type: String,
      enum: ['active', 'released', 'shipped'],
      required: true,
      default: 'active',
      index: true,
    },
    reserveKey: { type: String, trim: true },
    releaseKey: { type: String, trim: true },
    shipmentKey: { type: String, trim: true },
    shipmentMovementIds: { type: [Schema.Types.ObjectId], ref: 'WmsMovement', default: [] },
    releasedAt: { type: Date },
    shippedAt: { type: Date },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: COLLECTION },
);

// Each lifecycle key is unique in its own operation namespace. Sparse indexes keep
// backwards-compatible calls (without a key) possible while the reservation id
// itself still makes release/shipment retries idempotent.
wmsReservationSchema.index({ reserveKey: 1 }, { unique: true, sparse: true, name: 'reserveKey_1' });
wmsReservationSchema.index({ releaseKey: 1 }, { unique: true, sparse: true, name: 'releaseKey_1' });
wmsReservationSchema.index(
  { shipmentKey: 1 },
  { unique: true, sparse: true, name: 'shipmentKey_1' },
);
wmsReservationSchema.index(
  { variantId: 1, warehouseCode: 1, status: 1, createdAt: 1 },
  { name: 'variant_warehouse_status_createdAt' },
);
wmsReservationSchema.index(
  { shipmentMovementIds: 1 },
  { name: 'shipmentMovementIds_1', sparse: true },
);

export type WmsReservation = InferSchemaType<typeof wmsReservationSchema>;
export type WmsReservationDocument = mongoose.HydratedDocument<WmsReservation>;

const WmsReservationModel: mongoose.Model<WmsReservationDocument> =
  (mongoose.models.WmsReservation as mongoose.Model<WmsReservationDocument>) ||
  mongoose.model<WmsReservationDocument>('WmsReservation', wmsReservationSchema);

let indexesReady: Promise<void> | undefined;

/** Reservation idempotency relies on these indexes even when autoIndex is disabled. */
export function ensureWmsReservationIndexes(): Promise<void> {
  if (!indexesReady) {
    indexesReady = Promise.all([
      WmsReservationModel.collection.createIndex(
        { reserveKey: 1 },
        { unique: true, sparse: true, name: 'reserveKey_1' },
      ),
      WmsReservationModel.collection.createIndex(
        { releaseKey: 1 },
        { unique: true, sparse: true, name: 'releaseKey_1' },
      ),
      WmsReservationModel.collection.createIndex(
        { shipmentKey: 1 },
        { unique: true, sparse: true, name: 'shipmentKey_1' },
      ),
      WmsReservationModel.collection.createIndex(
        { variantId: 1, warehouseCode: 1, status: 1, createdAt: 1 },
        { name: 'variant_warehouse_status_createdAt' },
      ),
      WmsReservationModel.collection.createIndex(
        { shipmentMovementIds: 1 },
        { name: 'shipmentMovementIds_1', sparse: true },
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

export default WmsReservationModel;
