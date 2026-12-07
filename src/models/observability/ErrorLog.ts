import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'error_logs';

const errorLogSchema = new Schema(
  {
    level: {
      type: String,
      enum: ['error', 'warning', 'info', 'success', 'debug'],
      default: 'error',
      index: true,
    },
    category: {
      type: String,
      enum: [
        'api',
        'payment',
        'sync',
        'marketplace',
        'ai',
        'system',
        'wms',
        'seo',
        'auth',
        'inventory',
        'shipping',
        'holoo',
      ],
      default: 'system',
      index: true,
    },
    source: { type: String, required: true, trim: true, index: true },
    message: { type: String, required: true, trim: true },
    stack: { type: String },
    statusCode: { type: Number, min: 100, max: 599 },
    route: { type: String, trim: true },
    method: { type: String, trim: true },
    requestId: { type: String, trim: true, index: true },
    sessionId: { type: String, trim: true, index: true },
    ip: { type: String, trim: true, index: true },
    userAgent: { type: String, trim: true },
    userId: { type: Schema.Types.ObjectId, index: true },
    fingerprint: { type: String, trim: true, index: true },
    occurrenceCount: { type: Number, min: 1, default: 1 },
    lastSeenAt: { type: Date, index: true },
    metadata: { type: Schema.Types.Mixed },
    // Preserve the upstream/request body independently from the human summary
    // and normalized metadata so investigations never lose the raw structure.
    rawPayload: { type: Schema.Types.Mixed },
    resolvedAt: { type: Date, index: true },
    resolvedBy: { type: Schema.Types.ObjectId },
    resolvedNote: { type: String, trim: true },
  },
  { timestamps: true },
);

errorLogSchema.index({ createdAt: -1 });
errorLogSchema.index({ level: 1, category: 1, createdAt: -1 });
errorLogSchema.index({ resolvedAt: 1, createdAt: -1 });
errorLogSchema.index({ level: 1, resolvedAt: 1, createdAt: -1, _id: -1, source: 1 });
errorLogSchema.index({ source: 1, createdAt: -1 });
errorLogSchema.index({ fingerprint: 1, createdAt: -1 });
errorLogSchema.index({ route: 1, createdAt: -1 });
errorLogSchema.index({ requestId: 1, createdAt: -1 });
errorLogSchema.index({ message: 'text', source: 'text', route: 'text' });

export type ErrorLogDocument = InferSchemaType<typeof errorLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ErrorLogModel =
  (mongoose.models.ErrorLog as mongoose.Model<ErrorLogDocument>) ||
  mongoose.model<ErrorLogDocument>('ErrorLog', errorLogSchema, COLLECTION);

let errorIndexPromise: Promise<void> | null = null;

export function ensureErrorLogIndexes(): Promise<void> {
  errorIndexPromise ??= Promise.all([
    ErrorLogModel.collection.createIndex({ createdAt: -1 }),
    ErrorLogModel.collection.createIndex({ level: 1, category: 1, createdAt: -1 }),
    ErrorLogModel.collection.createIndex({ resolvedAt: 1, createdAt: -1 }),
    ErrorLogModel.collection.createIndex({
      level: 1,
      resolvedAt: 1,
      createdAt: -1,
      _id: -1,
      source: 1,
    }),
    ErrorLogModel.collection.createIndex({ source: 1, createdAt: -1 }),
    ErrorLogModel.collection.createIndex({ fingerprint: 1, createdAt: -1 }),
    ErrorLogModel.collection.createIndex({ route: 1, createdAt: -1 }),
    ErrorLogModel.collection.createIndex({ requestId: 1, createdAt: -1 }),
  ])
    .then(() => undefined)
    .catch((error) => {
      errorIndexPromise = null;
      console.error('[error-log] index ensure failed', error);
    });
  return errorIndexPromise;
}
