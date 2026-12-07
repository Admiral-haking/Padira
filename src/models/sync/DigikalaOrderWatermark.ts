import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const digikalaOrderWatermarkSchema = new Schema(
  {
    vendorId: { type: String, required: true, unique: true, trim: true },
    lastSeenOrderId: { type: Number, required: true, min: 0, default: 0 },
    lastFullReconcileAt: { type: Date },
  },
  { timestamps: true },
);

export type DigikalaOrderWatermark = InferSchemaType<typeof digikalaOrderWatermarkSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const DigikalaOrderWatermarkModel =
  (mongoose.models.DigikalaOrderWatermark as mongoose.Model<DigikalaOrderWatermark>) ||
  mongoose.model<DigikalaOrderWatermark>(
    'DigikalaOrderWatermark',
    digikalaOrderWatermarkSchema,
    'digikala_order_watermarks',
  );

export default DigikalaOrderWatermarkModel;
