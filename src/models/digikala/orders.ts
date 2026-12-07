import { Document, Model, Schema, model, models } from 'mongoose';

interface IDgkOrder extends Document {
  amount: number;
  title: string;
  vendorId?: string;
  dgkVariantId: number;
  quantity: number;
  unitCostSnapshot?: number;
  barcode?: string;
  dgkOrderId: number;
  dgkOrderItemId: number;
  dgkActiveOrderItemId?: number;
  dgkShipmentId?: number;
  inventoryLineKey?: string;
  dgkImageUrl: string;
  status: 'pending' | 'processed' | 'returned' | 'canceled';
  paymentType: 'cache' | 'credit';
  inventoryState?: 'pending' | 'processing' | 'applied' | 'reverted' | 'failed';
  inventoryLedgerVersion?: number;
  inventoryProcessingAt?: Date;
  inventoryProcessingOp?: 'deduct' | 'restore';
  inventoryError?: string;
  inventoryErrorAt?: Date;
  inventoryRestoredQuantity?: number;
  inventoryRequestedQuantity?: number;
  inventoryAppliedQuantity?: number;
  inventoryShortfallQuantity?: number;
  inventoryOversold?: boolean;
  inventoryQuarantineReason?: string;
  inventoryQuarantinedAt?: Date;
}

const DgkOrderSchema = new Schema<IDgkOrder>(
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
    vendorId: {
      type: String,
      required: false,
      trim: true,
      index: true,
    },
    dgkVariantId: {
      type: Number,
      required: true,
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
    dgkOrderId: {
      type: Number,
      required: true,
    },
    dgkOrderItemId: {
      type: Number,
      required: true,
    },
    dgkActiveOrderItemId: {
      type: Number,
      required: false,
    },
    dgkShipmentId: {
      type: Number,
      required: false,
    },
    inventoryLineKey: {
      type: String,
      required: false,
      trim: true,
    },
    dgkImageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'processed', 'returned', 'canceled'],
      default: 'pending',
    },
    paymentType: {
      type: String,
      required: true,
      enum: ['cache', 'credit'],
      default: 'cache',
    },
    inventoryState: {
      type: String,
      enum: ['pending', 'processing', 'applied', 'reverted', 'failed'],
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
      enum: ['deduct', 'restore'],
      required: false,
    },
    inventoryError: {
      type: String,
      required: false,
      trim: true,
    },
    inventoryErrorAt: {
      type: Date,
      required: false,
    },
    inventoryRestoredQuantity: {
      type: Number,
      required: false,
      min: 0,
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
    inventoryQuarantineReason: {
      type: String,
      required: false,
      trim: true,
    },
    inventoryQuarantinedAt: {
      type: Date,
      required: false,
    },
  },
  {
    timestamps: true, // Adds createdAt and updatedAt fields automatically
  },
);

// Optional: Add indexes for better query performance
DgkOrderSchema.index({ status: 1 });
DgkOrderSchema.index({ createdAt: -1, status: 1 });
DgkOrderSchema.index({ dgkVariantId: 1 });
DgkOrderSchema.index({ status: 1, vendorId: 1, dgkVariantId: 1 });
DgkOrderSchema.index({ status: 1, vendorId: 1, barcode: 1 });
DgkOrderSchema.index({ inventoryState: 1, inventoryProcessingAt: 1, createdAt: -1 });
DgkOrderSchema.index({ inventoryOversold: 1, createdAt: -1 });
DgkOrderSchema.index(
  { vendorId: 1, dgkOrderId: 1, dgkOrderItemId: 1, dgkVariantId: 1 },
  {
    unique: true,
    name: 'vendorId_1_dgkOrderId_1_dgkOrderItemId_1_dgkVariantId_1',
    partialFilterExpression: { vendorId: { $type: 'string' } },
  },
);
DgkOrderSchema.index(
  { vendorId: 1, inventoryLineKey: 1 },
  {
    unique: true,
    name: 'vendorId_1_inventoryLineKey_1',
    partialFilterExpression: {
      vendorId: { $type: 'string' },
      inventoryLineKey: { $type: 'string' },
    },
  },
);

if (process.env.NODE_ENV === 'development') {
  delete models.DgkOrder;
}

const DgkOrder: Model<IDgkOrder> = models.DgkOrder || model<IDgkOrder>('DgkOrder', DgkOrderSchema);

function sameIndexKey(index: { key?: Record<string, unknown> }, key: Record<string, 1>) {
  return JSON.stringify(index.key ?? {}) === JSON.stringify(key);
}

async function dropIndexIfExists(name: string) {
  try {
    await DgkOrder.collection.dropIndex(name);
  } catch (err: any) {
    if (err?.codeName !== 'IndexNotFound' && err?.code !== 27) throw err;
  }
}

export async function ensureDgkOrderIndexes() {
  const indexes = await DgkOrder.collection.indexes();

  for (const index of indexes) {
    if (
      index.name &&
      (sameIndexKey(index, { dgkOrderId: 1, dgkOrderItemId: 1 }) ||
        sameIndexKey(index, { dgkOrderId: 1, dgkOrderItemId: 1, dgkVariantId: 1 }))
    ) {
      await dropIndexIfExists(index.name);
    }
  }

  const current = indexes.find(
    (index) => index.name === 'vendorId_1_dgkOrderId_1_dgkOrderItemId_1_dgkVariantId_1',
  );
  if (
    current &&
    current.name &&
    (!sameIndexKey(current, { vendorId: 1, dgkOrderId: 1, dgkOrderItemId: 1, dgkVariantId: 1 }) ||
      !current.partialFilterExpression)
  ) {
    await dropIndexIfExists(current.name);
  }

  await DgkOrder.collection.createIndex(
    { vendorId: 1, dgkOrderId: 1, dgkOrderItemId: 1, dgkVariantId: 1 },
    {
      unique: true,
      name: 'vendorId_1_dgkOrderId_1_dgkOrderItemId_1_dgkVariantId_1',
      partialFilterExpression: { vendorId: { $type: 'string' } },
    },
  );
  await DgkOrder.collection.createIndex(
    { vendorId: 1, inventoryLineKey: 1 },
    {
      unique: true,
      name: 'vendorId_1_inventoryLineKey_1',
      partialFilterExpression: {
        vendorId: { $type: 'string' },
        inventoryLineKey: { $type: 'string' },
      },
    },
  );
  await DgkOrder.collection.createIndex(
    { status: 1, vendorId: 1, dgkVariantId: 1 },
    { name: 'status_1_vendorId_1_dgkVariantId_1' },
  );
  await DgkOrder.collection.createIndex(
    { status: 1, vendorId: 1, barcode: 1 },
    { name: 'status_1_vendorId_1_barcode_1' },
  );
  await DgkOrder.collection.createIndex({ inventoryState: 1 }, { name: 'inventoryState_1' });
  await DgkOrder.collection.createIndex(
    { inventoryState: 1, inventoryProcessingAt: 1, createdAt: -1 },
    { name: 'inventoryState_1_inventoryProcessingAt_1_createdAt_-1' },
  );
  await DgkOrder.collection.createIndex(
    { inventoryOversold: 1, inventoryShortfallQuantity: 1 },
    { name: 'inventoryOversold_1_inventoryShortfallQuantity_1' },
  );
  await DgkOrder.collection.createIndex(
    { inventoryOversold: 1, createdAt: -1 },
    { name: 'inventoryOversold_1_createdAt_-1' },
  );
}

export default DgkOrder;
