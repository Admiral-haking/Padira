import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'seo_keywords';

/**
 * Trending / seasonal / evergreen keywords the engine weaves into generated
 * metadata. Refreshed periodically by the trend engine (DeepSeek + the Persian
 * calendar today, with room for an external trends API later). Records expire via
 * `validTo` so out-of-season terms stop influencing copy automatically.
 */
const seoKeywordSchema = new Schema(
  {
    term: { type: String, required: true, trim: true },
    kind: {
      type: String,
      enum: ['trend', 'seasonal', 'occasion', 'evergreen'],
      default: 'trend',
      index: true,
    },
    locale: { type: String, default: 'fa-IR' },
    // 0..100 relative interest/priority used to rank which terms to apply first.
    score: { type: Number, default: 50 },
    // Search intent and estimated ranking difficulty (0..100). Used to favour
    // high-volume, lower-competition, buyer-intent terms when applying keywords.
    intent: {
      type: String,
      enum: ['transactional', 'informational', 'navigational'],
      default: 'transactional',
    },
    difficulty: { type: Number, default: 50 },
    // The occasion/event this term belongs to (e.g. "یلدا", "بلک‌فرایدی").
    occasion: { type: String },
    // Optional product categories this term is relevant to (free-form labels).
    categories: { type: [String], default: [] },
    source: {
      type: String,
      enum: ['deepseek', 'calendar', 'external', 'gsc', 'web'],
      default: 'deepseek',
    },
    validFrom: { type: Date },
    validTo: { type: Date },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

seoKeywordSchema.index({ term: 1, occasion: 1 }, { unique: false });

export type SeoKeywordDocument = InferSchemaType<typeof seoKeywordSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SeoKeywordModel =
  (mongoose.models.SeoKeyword as mongoose.Model<SeoKeywordDocument>) ||
  mongoose.model<SeoKeywordDocument>('SeoKeyword', seoKeywordSchema, COLLECTION);
