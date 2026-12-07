import mongoose, { Schema, type InferSchemaType } from 'mongoose';

export type MarketplaceInventoryChannel = 'digikala' | 'snapp' | 'basalaam';
export type MarketplaceInventoryOperation = 'reserve' | 'release' | 'deduct' | 'restore';

const COLLECTION = 'marketplace_inventory_movements';

const adjustmentSchema = new Schema(
  {
    variantId: { type: Schema.Types.ObjectId, required: true },
    requestedDelta: { type: Number, required: true },
    appliedDelta: { type: Number, required: true },
    shortfall: { type: Number, required: true, min: 0, default: 0 },
    baseQuantityBefore: { type: Number, required: true, min: 0 },
    baseQuantityAfter: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const marketplaceInventoryMovementSchema = new Schema(
  {
    operationKey: { type: String, required: true, trim: true },
    fingerprint: { type: String, required: true },
    payloadFingerprint: { type: String, required: true },
    channel: {
      type: String,
      required: true,
      enum: ['digikala', 'snapp', 'basalaam'],
      index: true,
    },
    vendorId: { type: String, required: true, trim: true },
    externalOrderId: { type: String, required: true, trim: true },
    externalOrderItemId: { type: String, required: true, trim: true },
    inventoryLineKey: { type: String, required: true, trim: true },
    operation: {
      type: String,
      required: true,
      enum: ['reserve', 'release', 'deduct', 'restore'],
      index: true,
    },
    /** Stable business movement identity, e.g. a confirmed SnapShop sale. */
    movementType: { type: String, trim: true, index: true },
    operationVersion: { type: String, trim: true },
    orderDocumentId: { type: Schema.Types.ObjectId, required: true },
    adjustments: {
      type: [adjustmentSchema],
      default: [],
    },
    status: {
      type: String,
      required: true,
      enum: ['applied'],
      default: 'applied',
    },
    targetInventoryState: { type: String, required: true, trim: true },
    appliedAt: { type: Date, required: true, default: Date.now },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true, collection: COLLECTION },
);

marketplaceInventoryMovementSchema.index(
  { operationKey: 1 },
  { unique: true, name: 'operationKey_1' },
);
marketplaceInventoryMovementSchema.index(
  {
    channel: 1,
    vendorId: 1,
    externalOrderId: 1,
    inventoryLineKey: 1,
    movementType: 1,
    operation: 1,
    operationVersion: 1,
  },
  { unique: true, sparse: true, name: 'channel_vendor_order_line_movement_type_operation_version' },
);
marketplaceInventoryMovementSchema.index(
  { channel: 1, vendorId: 1, externalOrderId: 1, externalOrderItemId: 1, createdAt: -1 },
  { name: 'marketplace_order_item_createdAt' },
);
marketplaceInventoryMovementSchema.index(
  { 'adjustments.variantId': 1, createdAt: -1 },
  { name: 'variant_createdAt' },
);

export type MarketplaceInventoryMovement = InferSchemaType<
  typeof marketplaceInventoryMovementSchema
>;
export type MarketplaceInventoryMovementDocument =
  mongoose.HydratedDocument<MarketplaceInventoryMovement>;

const MarketplaceInventoryMovementModel: mongoose.Model<MarketplaceInventoryMovement> =
  (mongoose.models.MarketplaceInventoryMovement as mongoose.Model<MarketplaceInventoryMovement>) ||
  mongoose.model<MarketplaceInventoryMovement>(
    'MarketplaceInventoryMovement',
    marketplaceInventoryMovementSchema,
  );

let indexesReady: Promise<void> | undefined;

/**
 * Production disables Mongoose auto-indexing. The unique operation key is a
 * correctness requirement (not merely a query optimisation), so create it
 * explicitly before the first marketplace inventory transaction in a process.
 */
export function ensureMarketplaceInventoryMovementIndexes(): Promise<void> {
  if (!indexesReady) {
    indexesReady = (async () => {
      // Remove the short-lived pre-release identity index. It omitted the
      // external order id and therefore treated the same product line in two
      // different orders as one operation.
      try {
        await MarketplaceInventoryMovementModel.collection.dropIndex(
          'channel_vendor_order_line_operation_version',
        );
      } catch (error) {
        const code = Number((error as { code?: unknown })?.code);
        if (code !== 26 && code !== 27) throw error;
      }
      try {
        await MarketplaceInventoryMovementModel.collection.dropIndex(
          'channel_vendor_line_operation_version',
        );
      } catch (error) {
        const code = Number((error as { code?: unknown })?.code);
        if (code !== 26 && code !== 27) throw error;
      }
      await Promise.all([
        MarketplaceInventoryMovementModel.collection.createIndex(
          { operationKey: 1 },
          { unique: true, name: 'operationKey_1' },
        ),
        MarketplaceInventoryMovementModel.collection.createIndex(
          {
            channel: 1,
            vendorId: 1,
            externalOrderId: 1,
            inventoryLineKey: 1,
            movementType: 1,
            operation: 1,
            operationVersion: 1,
          },
          {
            unique: true,
            sparse: true,
            name: 'channel_vendor_order_line_movement_type_operation_version',
          },
        ),
        MarketplaceInventoryMovementModel.collection.createIndex(
          {
            channel: 1,
            vendorId: 1,
            externalOrderId: 1,
            externalOrderItemId: 1,
            createdAt: -1,
          },
          { name: 'marketplace_order_item_createdAt' },
        ),
        MarketplaceInventoryMovementModel.collection.createIndex(
          { 'adjustments.variantId': 1, createdAt: -1 },
          { name: 'variant_createdAt' },
        ),
      ]);
    })()
      .then(() => undefined)
      .catch((error) => {
        indexesReady = undefined;
        throw error;
      });
  }
  return indexesReady;
}

export default MarketplaceInventoryMovementModel;
