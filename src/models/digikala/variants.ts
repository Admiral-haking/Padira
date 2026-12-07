import { Document, model, Model, models, Schema, Types } from 'mongoose';

interface DgkVariants extends Document<Types.ObjectId> {
  productId?: Types.ObjectId;
  variantId?: Types.ObjectId;
  barcode: string;
  dgkVariantId: number;
  dgkProductId: number;
  quantity: number;
  active?: boolean;
  displayName: string;
  imageUrl?: string;
  productUrl?: string;
  vendorId: string;
  price: number;
  /** Digikala active promotion (discounted) price (تومان) — read-only, display. */
  promotionPrice?: number;
  /** Digikala reference/market price (تومان) — read-only, for display only. */
  referencePrice?: number;
  /** Digikala-side reservation count — read-only, for display only. */
  digikalaReservation?: number;
  /** Seller-side reservation count — read-only, for display only. */
  sellerReservation?: number;
  /** Stock physically held in Digikala warehouses — read-only, for display/calculation. */
  warehouseStock?: number;
  /** Stock on the way to Digikala warehouses — read-only, for display only. */
  onTheWayStock?: number;
  /**
   * Digikala's `is_archived`. An archived listing cannot be activated, so a
   * re-activation attempt on one is guaranteed to 400 — which is what our
   * restock path kept doing. The field is in every variants response and the
   * type already declared it; nothing had ever stored it.
   */
  archived?: boolean;
  /** Last stock value our system intentionally pushed to Digikala. */
  lastIntendedSellerStock?: number;
  /** Timestamp of the last stock push initiated by our system. */
  lastStockPushedAt?: Date;
  /**
   * Earliest time we may try to re-activate this listing again.
   *
   * Re-activation is best effort and Digikala rejects some variants outright
   * (400). Without a cooldown every stock push retried the same doomed call —
   * 150 failures in twelve hours against a rate limit the real pushes need.
   */
  activationRetryAt?: Date;
  /** Why the last re-activation attempt failed, for the operator. */
  activationError?: string;
  linkageIssue?: string;
}

const schema = new Schema<DgkVariants>(
  {
    productId: {
      type: Schema.Types.ObjectId,
    },
    variantId: {
      type: Schema.Types.ObjectId,
    },
    barcode: {
      type: String,
    },
    dgkVariantId: {
      type: Number,
      required: true,
    },
    dgkProductId: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    active: {
      type: Boolean,
      default: true,
      index: true,
    },
    displayName: {
      type: String,
      required: true,
    },
    imageUrl: { type: String },
    productUrl: { type: String },
    vendorId: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
    },
    promotionPrice: { type: Number },
    referencePrice: { type: Number },
    digikalaReservation: { type: Number },
    sellerReservation: { type: Number },
    warehouseStock: { type: Number },
    onTheWayStock: { type: Number },
    archived: { type: Boolean },
    lastIntendedSellerStock: { type: Number },
    lastStockPushedAt: { type: Date },
    activationRetryAt: { type: Date },
    activationError: { type: String, trim: true },
    linkageIssue: { type: String, trim: true },
  },
  {
    timestamps: true, // adds createdAt and updatedAt fields
  },
);

schema.index({ productId: 1, variantId: 1 });
schema.index({ vendorId: 1, dgkVariantId: 1 }, { unique: true });
schema.index({ vendorId: 1, dgkProductId: 1 });
schema.index({ vendorId: 1, barcode: 1 });

if (process.env.NODE_ENV === 'development') {
  delete models.dgkVariant;
}
const DgkVariantModel: Model<DgkVariants> =
  models.dgkVariant || model<DgkVariants>('dgkVariant', schema);

export async function ensureDgkVariantIndexes() {
  const legacyIndex = 'dgkVariantId_1';

  try {
    const indexes = await DgkVariantModel.collection.indexes();
    const index = indexes.find((item) => item.name === legacyIndex);

    if (index?.unique) {
      await DgkVariantModel.collection.dropIndex(legacyIndex);
    }
  } catch (err: any) {
    if (err?.codeName !== 'IndexNotFound' && err?.code !== 27) {
      console.error('dgk legacy variant index cleanup failed', err);
    }
  }

  await DgkVariantModel.collection.createIndex(
    { vendorId: 1, dgkVariantId: 1 },
    { unique: true, name: 'vendorId_1_dgkVariantId_1' },
  );
  await DgkVariantModel.collection.createIndex(
    { vendorId: 1, barcode: 1 },
    { name: 'vendorId_1_barcode_1' },
  );
  await DgkVariantModel.collection.createIndex(
    { vendorId: 1, dgkProductId: 1 },
    { name: 'vendorId_1_dgkProductId_1' },
  );
  // The display/reconcile $lookups and presence queries match on variantId OR
  // barcode (without vendor scope), so index each on its own.
  await DgkVariantModel.collection.createIndex({ variantId: 1 }, { name: 'variantId_1' });
  await DgkVariantModel.collection.createIndex({ barcode: 1 }, { name: 'barcode_1' });
}

export default DgkVariantModel;
