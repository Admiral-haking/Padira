import mongoose, { InferSchemaType, Schema } from 'mongoose';

const COLLECTION = 'notification_flow_logs';

const notificationFlowLogSchema = new Schema(
  {
    event: {
      type: String,
      enum: [
        'order_confirmation',
        'order_processing',
        'payment_receipt',
        'shipment_tracking',
        'review_request',
        'order_completed',
      ],
      required: true,
    },
    channel: {
      type: String,
      enum: ['sms'],
      required: true,
    },
    status: {
      type: String,
      enum: ['sent', 'skipped', 'failed'],
      required: true,
    },
    recipient: { type: String, trim: true },
    entityType: { type: String, trim: true },
    entityId: { type: String, trim: true },
    dedupeKey: { type: String, trim: true },
    reason: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationFlowLogSchema.index({ event: 1, createdAt: -1 });
notificationFlowLogSchema.index({ entityType: 1, entityId: 1, createdAt: -1 });
notificationFlowLogSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export type NotificationFlowLogDocument = InferSchemaType<typeof notificationFlowLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const NotificationFlowLogModel =
  (mongoose.models.NotificationFlowLog as mongoose.Model<NotificationFlowLogDocument>) ||
  mongoose.model<NotificationFlowLogDocument>(
    'NotificationFlowLog',
    notificationFlowLogSchema,
    COLLECTION,
  );
