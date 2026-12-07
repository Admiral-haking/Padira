import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'seo_search_metrics';

/**
 * Per-page performance + indexing snapshot pulled from Google Search Console.
 * This is the real-world feedback that lets the SEO engine prioritise repairs
 * from what Google actually does (didn't index / impressions-without-clicks)
 * instead of only its internal heuristic audit.
 *
 * Keyed by route `slug` (matching MetaOverride.slug, e.g. "/product/foo") so it
 * joins straight onto the rest of the SEO pipeline.
 */
const seoSearchMetricSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, index: true, trim: true },
    // Absolute URL as reported by GSC, kept for traceability.
    url: { type: String, trim: true },

    // --- Performance (last sync window) ---
    clicks: { type: Number, default: 0 },
    impressions: { type: Number, default: 0 },
    ctr: { type: Number, default: 0 },
    position: { type: Number, default: 0 },
    // Top queries this page surfaces for, so the LLM can weave real demand in.
    topQueries: {
      type: [
        new Schema(
          {
            query: { type: String, trim: true },
            clicks: { type: Number, default: 0 },
            impressions: { type: Number, default: 0 },
            position: { type: Number, default: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },

    // Per-time-range performance, so the engine can weigh recency (last few days
    // = fresh problems / momentum) against breadth (90/180d = stable demand).
    // Keyed by window label, e.g. "d3", "d28", "d90". The flat fields above mirror
    // the freshest window so existing readers keep working unchanged.
    windows: {
      type: Map,
      of: new Schema(
        {
          days: { type: Number },
          clicks: { type: Number, default: 0 },
          impressions: { type: Number, default: 0 },
          ctr: { type: Number, default: 0 },
          position: { type: Number, default: 0 },
        },
        { _id: false },
      ),
      default: undefined,
    },

    // --- Indexing (URL Inspection / Coverage) ---
    // 'indexed' | 'crawled_not_indexed' | 'discovered_not_indexed' |
    // 'excluded' | 'error' | 'unknown'
    indexState: { type: String, default: 'unknown', index: true },
    indexDetail: { type: String, trim: true },

    syncedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true },
);

export type SeoSearchMetricDocument = InferSchemaType<typeof seoSearchMetricSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SeoSearchMetricModel =
  (mongoose.models.SeoSearchMetric as mongoose.Model<SeoSearchMetricDocument>) ||
  mongoose.model<SeoSearchMetricDocument>('SeoSearchMetric', seoSearchMetricSchema, COLLECTION);
