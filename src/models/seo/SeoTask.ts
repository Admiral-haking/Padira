import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'seo_tasks';

/**
 * Audit/queue record for every change the autonomous SEO engine makes. It stores
 * the full before/after SEO snapshot so any action is reversible from the admin
 * monitoring dashboard, plus the audit scores so operators can see the impact.
 */
const seoTaskSchema = new Schema(
  {
    // Target route key, matching MetaOverride.slug (e.g. "/product/foo").
    slug: { type: String, required: true, index: true, trim: true },
    entityType: {
      type: String,
      enum: ['product', 'category', 'page', 'blog'],
      required: true,
    },
    entityId: { type: String },
    entityTitle: { type: String },
    // What the engine did.
    action: {
      type: String,
      enum: [
        'optimize_meta',
        'optimize_jsonld',
        'trend_apply',
        'rewrite_body',
        'landing_page',
        'generate_faq',
        'noindex_page',
      ],
      default: 'optimize_meta',
    },
    status: {
      type: String,
      // `suggested` = awaiting admin approval (used for higher-risk body rewrites
      // and landing pages, which are generated automatically but applied manually).
      enum: ['applied', 'reverted', 'failed', 'skipped', 'suggested'],
      default: 'applied',
      index: true,
    },
    source: { type: String, enum: ['auto', 'manual'], default: 'auto' },
    // Reversible snapshots of MetaOverride.seo (Mixed: whole sub-doc or null).
    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },
    scoreBefore: { type: Number },
    scoreAfter: { type: Number },
    // Human-readable issues the audit found, and keywords woven in by the LLM.
    issues: { type: [String], default: [] },
    keywords: { type: [String], default: [] },
    note: { type: String },
    error: { type: String },
    revertedAt: { type: Date },
    // Closed-loop CTR feedback for optimize_meta tasks: the page's CTR/impressions
    // at the moment we changed the meta (baseline), plus the outcome once enough
    // post-change traffic has accrued. `outcome`: 'pending' until evaluated, then
    // 'improved' | 'neutral' | 'reverted'. Lets the engine learn whether a change
    // actually earned more clicks instead of blindly trusting its own heuristic.
    metrics: {
      type: new Schema(
        {
          baselineCtr: { type: Number },
          baselineImpressions: { type: Number },
          baselineAt: { type: Date },
          evaluatedCtr: { type: Number },
          evaluatedImpressions: { type: Number },
          evaluatedAt: { type: Date },
          outcome: {
            type: String,
            enum: ['pending', 'improved', 'neutral', 'reverted'],
          },
        },
        { _id: false },
      ),
      default: undefined,
    },
  },
  { timestamps: true },
);

seoTaskSchema.index({ createdAt: -1 });

export type SeoTaskDocument = InferSchemaType<typeof seoTaskSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SeoTaskModel =
  (mongoose.models.SeoTask as mongoose.Model<SeoTaskDocument>) ||
  mongoose.model<SeoTaskDocument>('SeoTask', seoTaskSchema, COLLECTION);
