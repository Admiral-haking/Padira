import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'price_history';

/**
 * Append-only snapshots of a variant's effective (offer-adjusted) price,
 * written whenever the price changes (backlog item 15). Used to render the
 * price trend and the lowest-price-in-N-days line on the product page.
 */
const priceHistorySchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, required: true, index: true },
    variantId: { type: Schema.Types.ObjectId, required: true },
    sku: { type: String, trim: true },
    price: { type: Number, required: true, min: 0 },
    // Storefront this price belonged to. The two sites price the same catalog
    // independently, so an unscoped trend would interleave both stores' numbers.
    // Absent on rows written before per-site pricing — treated as "either site".
    site: { type: String, trim: true },
    at: { type: Date, required: true, default: () => new Date() },
  },
  { timestamps: false },
);

priceHistorySchema.index({ productId: 1, at: -1 });
priceHistorySchema.index({ productId: 1, variantId: 1, at: -1 });
priceHistorySchema.index({ productId: 1, site: 1, at: -1 });

export type PriceHistoryDocument = InferSchemaType<typeof priceHistorySchema> & {
  _id: mongoose.Types.ObjectId;
};

export const PriceHistoryModel =
  (mongoose.models.PriceHistory as mongoose.Model<PriceHistoryDocument>) ||
  mongoose.model<PriceHistoryDocument>('PriceHistory', priceHistorySchema, COLLECTION);
