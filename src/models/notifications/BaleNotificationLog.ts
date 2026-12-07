import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'bale_notification_logs';

const baleNotificationLogSchema = new Schema(
  {
    dedupeKey: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true },
    chatId: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['sending', 'sent', 'failed', 'skipped'],
      required: true,
      default: 'sent',
    },
    attempts: { type: Number, min: 0, default: 0 },
    lastError: { type: String, trim: true },
    sentAt: { type: Date },
    payloadSummary: { type: String, trim: true },
  },
  { timestamps: true },
);

baleNotificationLogSchema.index({ dedupeKey: 1, chatId: 1 }, { unique: true });
baleNotificationLogSchema.index({ type: 1, createdAt: -1 });
baleNotificationLogSchema.index({ status: 1, createdAt: -1 });

export type BaleNotificationLogDocument = InferSchemaType<typeof baleNotificationLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const BaleNotificationLogModel =
  (mongoose.models.BaleNotificationLog as mongoose.Model<BaleNotificationLogDocument>) ||
  mongoose.model<BaleNotificationLogDocument>(
    'BaleNotificationLog',
    baleNotificationLogSchema,
    COLLECTION,
  );
