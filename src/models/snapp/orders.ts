import { Document, Model, Schema, model, models } from 'mongoose';

interface ISnpOrder extends Document {
  amount: number;
  title: string;
  snpVariantId: string;
  quantity: number;
  unitCostSnapshot?: number;
  barcode?: string;
  snpOrderId: number;
  vendorId?: string;
  status: string;
  shipmentStatus?: 'pending' | 'shipped';
  trackingCode?: string;
  shippingCarrier?: string;
  shippedAt?: Date;
  shipmentSource?: 'platform' | 'admin';
  inventoryState?: 'pending' | 'reserved' | 'processing' | 'applied' | 'failed' | 'canceled';
  inventoryLedgerVersion?: number;
  inventoryMovementRevision?: number;
  inventoryProcessingAt?: Date;
  inventoryProcessingOp?: 'reserve' | 'release' | 'apply' | 'restore';
  inventoryRequestedQuantity?: number;
  inventoryAppliedQuantity?: number;
  inventoryReturnedQuantity?: number;
  inventoryShortfallQuantity?: number;
  inventoryOversold?: boolean;
  inventoryError?: string;
  inventoryErrorAt?: Date;
}

const SnpOrderSchema = new Schema<ISnpOrder>(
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
    snpVariantId: {
      type: String,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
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
    snpOrderId: {
      type: Number,
      required: true,
    },
    vendorId: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      required: true,
    },
    shipmentStatus: { type: String, enum: ['pending', 'shipped'], default: 'pending', index: true },
    trackingCode: { type: String, trim: true },
    shippingCarrier: { type: String, trim: true },
    shippedAt: { type: Date },
    shipmentSource: { type: String, enum: ['platform', 'admin'] },
    inventoryState: {
      type: String,
      enum: ['pending', 'reserved', 'processing', 'applied', 'failed', 'canceled'],
      default: 'pending',
      index: true,
    },
    inventoryLedgerVersion: {
      type: Number,
      required: false,
      min: 1,
    },
    inventoryMovementRevision: {
      type: Number,
      required: false,
      min: 0,
      default: 0,
    },
    inventoryProcessingAt: {
      type: Date,
      required: false,
    },
    inventoryProcessingOp: {
      type: String,
      enum: ['reserve', 'release', 'apply', 'restore'],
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
    inventoryReturnedQuantity: {
      type: Number,
      required: false,
      min: 0,
      default: 0,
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
    inventoryError: {
      type: String,
      required: false,
    },
    inventoryErrorAt: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt fields automatically
  },
);

// Optional: Add indexes for better query performance
SnpOrderSchema.index({ status: 1 });
SnpOrderSchema.index({ createdAt: -1, status: 1 });
SnpOrderSchema.index({ snpVariantId: 1 });
SnpOrderSchema.index({ inventoryState: 1, inventoryProcessingAt: 1, createdAt: -1 });
SnpOrderSchema.index({ inventoryOversold: 1, createdAt: -1 });
SnpOrderSchema.index(
  { vendorId: 1, snpOrderId: 1, snpVariantId: 1 },
  {
    unique: true,
    name: 'vendorId_1_snpOrderId_1_snpVariantId_1',
    partialFilterExpression: { vendorId: { $type: 'string' } },
  },
);

if (process.env.NODE_ENV === 'development') {
  delete models.SnpOrder;
}

const SnpOrder: Model<ISnpOrder> = models.SnpOrder || model<ISnpOrder>('SnpOrder', SnpOrderSchema);

function sameIndexKey(index: { key?: Record<string, unknown> }, key: Record<string, 1>) {
  return JSON.stringify(index.key ?? {}) === JSON.stringify(key);
}

async function dropIndexIfExists(name: string) {
  try {
    await SnpOrder.collection.dropIndex(name);
  } catch (err: any) {
    if (err?.codeName !== 'IndexNotFound' && err?.code !== 27) throw err;
  }
}

export async function ensureSnpOrderIndexes() {
  const indexes = await SnpOrder.collection.indexes();
  const current = indexes.find((index) => index.name === 'vendorId_1_snpOrderId_1_snpVariantId_1');
  if (
    current &&
    current.name &&
    (!sameIndexKey(current, { vendorId: 1, snpOrderId: 1, snpVariantId: 1 }) ||
      !current.partialFilterExpression)
  ) {
    await dropIndexIfExists(current.name);
  }

  await SnpOrder.collection.createIndex(
    { vendorId: 1, snpOrderId: 1, snpVariantId: 1 },
    {
      unique: true,
      name: 'vendorId_1_snpOrderId_1_snpVariantId_1',
      partialFilterExpression: { vendorId: { $type: 'string' } },
    },
  );
  await SnpOrder.collection.createIndex({ inventoryState: 1 }, { name: 'inventoryState_1' });
  await SnpOrder.collection.createIndex(
    { inventoryState: 1, inventoryProcessingAt: 1, createdAt: -1 },
    { name: 'inventoryState_1_inventoryProcessingAt_1_createdAt_-1' },
  );
  await SnpOrder.collection.createIndex(
    { inventoryOversold: 1, inventoryShortfallQuantity: 1 },
    { name: 'inventoryOversold_1_inventoryShortfallQuantity_1' },
  );
  await SnpOrder.collection.createIndex(
    { inventoryOversold: 1, createdAt: -1 },
    { name: 'inventoryOversold_1_createdAt_-1' },
  );
}

export default SnpOrder;
