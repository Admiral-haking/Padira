import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'stock_notifications';

// A customer's request to be told when an out-of-stock product is available again.
const stockNotificationSchema = new Schema(
  {
    kind: {
      type: String,
      enum: ['stock', 'price_drop'],
      default: 'stock',
      index: true,
    },
    productId: { type: Schema.Types.ObjectId, required: true, index: true },
    productSlug: { type: String, required: true, trim: true },
    productTitle: { type: String, trim: true },
    variantId: { type: Schema.Types.ObjectId },
    phone: { type: String, required: true, trim: true },
    targetPrice: { type: Number, min: 0 },
    lastKnownPrice: { type: Number, min: 0 },
    notifiedPrice: { type: Number, min: 0 },
    status: {
      type: String,
      enum: ['pending', 'notified', 'cancelled'],
      default: 'pending',
      index: true,
    },
    notifiedAt: { type: Date },
  },
  { timestamps: true },
);

// One pending request per (product, variant, phone, kind) — re-submitting just refreshes it.
stockNotificationSchema.index(
  { productId: 1, variantId: 1, phone: 1, kind: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['pending', 'notified', 'cancelled'] } },
  },
);
stockNotificationSchema.index({ status: 1, kind: 1, createdAt: -1 });

export type StockNotificationDocument = InferSchemaType<typeof stockNotificationSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const StockNotificationModel =
  (mongoose.models.StockNotification as mongoose.Model<StockNotificationDocument>) ||
  mongoose.model<StockNotificationDocument>(
    'StockNotification',
    stockNotificationSchema,
    COLLECTION,
  );
