import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'ai_response_cache';

const aiResponseCacheSchema = new Schema(
  {
    key: { type: String, required: true, trim: true },
    provider: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    task: { type: String, required: true, trim: true },
    requestHash: { type: String, required: true, trim: true },
    response: { type: Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true },
    hits: { type: Number, min: 0, default: 0 },
    lastUsedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

aiResponseCacheSchema.index({ key: 1 }, { unique: true });
aiResponseCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
aiResponseCacheSchema.index({ task: 1, updatedAt: -1 });

export type AiResponseCacheDocument = InferSchemaType<typeof aiResponseCacheSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AiResponseCacheModel =
  (mongoose.models.AiResponseCache as mongoose.Model<AiResponseCacheDocument>) ||
  mongoose.model<AiResponseCacheDocument>('AiResponseCache', aiResponseCacheSchema, COLLECTION);
