import { Document, Model, Schema, model, models } from 'mongoose';

interface IBslOrder extends Document {
  amount: number;
  title: string;
  bslProductId: number;
  bslVariantId: number;
  quantity: number;
  unitCostSnapshot?: number;
  barcode?: string;
  vendorId?: string;
  bslOrderId: number;
  bslOrderItemId: number;
  bslImageUrl: string;
  paymentType: 'cache' | 'credit';
  bslOrderStatus: number;
  trackingCode?: string;
  shipmentNumber?: string;
  trackingLink?: string;
  shippingMethod?: string;
  shippedAt?: Date;
  inventoryState?: 'pending' | 'reserved' | 'processing' | 'applied' | 'failed';
  inventoryLedgerVersion?: number;
  inventoryProcessingAt?: Date;
  inventoryProcessingOp?: 'apply' | 'reserve' | 'release' | 'restore';
  inventoryRequestedQuantity?: number;
  inventoryAppliedQuantity?: number;
  inventoryShortfallQuantity?: number;
  inventoryOversold?: boolean;
  inventoryBacklogAt?: Date;
}

const BslOrderSchema = new Schema<IBslOrder>(
  {
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    bslProductId: {
      type: Number,
      required: true,
    },
    bslVariantId: {
      type: Number,
      default: null,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitCostSnapshot: {
      type: Number,
      required: false,
      min: 0,
    },
    barcode: {
      type: String,
      required: false,
      trim: true,
    },
    vendorId: {
      type: String,
      required: false,
      trim: true,
      index: true,
    },
    bslOrderId: {
      type: Number,
      required: true,
    },
    bslOrderItemId: {
      type: Number,
      required: true,
    },
    bslOrderStatus: {
      type: Number,
      required: true,
    },
    trackingCode: { type: String, trim: true, index: true },
    shipmentNumber: { type: String, trim: true },
    trackingLink: { type: String, trim: true },
    shippingMethod: { type: String, trim: true },
    shippedAt: { type: Date },
    bslImageUrl: {
      type: String,
    },
    paymentType: {
      type: String,
      required: true,
      enum: ['cache', 'credit'],
      default: 'cache',
    },
    inventoryState: {
      type: String,
      enum: ['pending', 'reserved', 'processing', 'applied', 'failed'],
      default: 'pending',
      index: true,
    },
    inventoryLedgerVersion: {
      type: Number,
      required: false,
      min: 1,
    },
    inventoryProcessingAt: {
      type: Date,
      required: false,
    },
    inventoryProcessingOp: {
      type: String,
      enum: ['apply', 'reserve', 'release', 'restore'],
      required: false,
    },
    inventoryRequestedQuantity: {
      type: Number,
      required: false,
      min: 0,
    },
    inventoryAppliedQuantity: {
      type: Number,
      required: false,
      min: 0,
    },
    inventoryShortfallQuantity: {
      type: Number,
      required: false,
      min: 0,
      index: true,
    },
    inventoryOversold: {
      type: Boolean,
      required: false,
      index: true,
    },
    /**
     * Set when a live order older than the settle window is found to have never
     * deducted. Auto-deducting it would double-count against stock an operator
     * has already corrected by hand, so it is parked here for explicit review.
     */
    inventoryBacklogAt: {
      type: Date,
      required: false,
      index: true,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt fields automatically
  },
);

// Optional: Add indexes for better query performance
BslOrderSchema.index({ status: 1 });
BslOrderSchema.index({ createdAt: -1, bslOrderStatus: 1 });
BslOrderSchema.index({ bslVariantId: 1 });
BslOrderSchema.index({ vendorId: 1, bslOrderId: 1, bslOrderItemId: 1 }, { unique: true });
BslOrderSchema.index({ inventoryState: 1, inventoryProcessingAt: 1, createdAt: -1 });
BslOrderSchema.index({ inventoryOversold: 1, createdAt: -1 });

if (process.env.NODE_ENV === 'development') {
  delete models.BslOrder;
}

const BslOrder: Model<IBslOrder> = models.BslOrder || model<IBslOrder>('BslOrder', BslOrderSchema);

export async function ensureBslOrderIndexes() {
  const indexes = await BslOrder.collection.indexes();
  const oldUniqueIndex = indexes.find((index) => index.name === 'bslOrderId_1_bslOrderItemId_1');
  if (oldUniqueIndex) {
    await BslOrder.collection.dropIndex('bslOrderId_1_bslOrderItemId_1');
  }
  await BslOrder.collection.createIndex(
    { vendorId: 1, bslOrderId: 1, bslOrderItemId: 1 },
    { unique: true, name: 'vendorId_1_bslOrderId_1_bslOrderItemId_1' },
  );
  await BslOrder.collection.createIndex({ inventoryState: 1 }, { name: 'inventoryState_1' });
  await BslOrder.collection.createIndex(
    { inventoryState: 1, inventoryProcessingAt: 1, createdAt: -1 },
    { name: 'inventoryState_1_inventoryProcessingAt_1_createdAt_-1' },
  );
  await BslOrder.collection.createIndex(
    { inventoryOversold: 1, inventoryShortfallQuantity: 1 },
    { name: 'inventoryOversold_1_inventoryShortfallQuantity_1' },
  );
  await BslOrder.collection.createIndex(
    { inventoryOversold: 1, createdAt: -1 },
    { name: 'inventoryOversold_1_createdAt_-1' },
  );
}

export default BslOrder;
