import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'meta_overrides';

const faqItemSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false },
);

const seoSchema = new Schema(
  {
    title: { type: String },
    description: { type: String },
    canonical: { type: String },
    noindex: { type: Boolean },
    ogImageId: { type: Schema.Types.ObjectId },
    jsonLd: Schema.Types.Mixed,
    // Approved Q&A pairs rendered as schema.org FAQPage for rich results.
    faq: { type: [faqItemSchema], default: undefined },
  },
  { _id: false },
);

const metaOverrideSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    seo: { type: seoSchema, default: undefined },
    // Who last set this override. The autonomous SEO engine only touches records
    // it owns ("auto"); anything a human saved ("manual") is left untouched so we
    // never clobber a hand-tuned title/description.
    managedBy: { type: String, enum: ['auto', 'manual'], default: 'manual' },
    lastAutoAt: { type: Date },
    // Persisted audit snapshot so the dashboard and incremental scans don't have
    // to re-audit every entity live on each request.
    entityType: { type: String, enum: ['product', 'category', 'page', 'blog'] },
    score: { type: Number },
    issues: { type: [String], default: undefined },
    scoredAt: { type: Date },
    // Hash of the entity's source (title/content/effective SEO). Lets a scan skip
    // entities that haven't changed since they were last audited.
    sourceHash: { type: String },
  },
  { timestamps: true },
);

metaOverrideSchema.index({ score: 1 });
metaOverrideSchema.index({ entityType: 1 });

export type MetaOverrideDocument = InferSchemaType<typeof metaOverrideSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const MetaOverrideModel =
  (mongoose.models.MetaOverride as mongoose.Model<MetaOverrideDocument>) ||
  mongoose.model<MetaOverrideDocument>('MetaOverride', metaOverrideSchema, COLLECTION);
