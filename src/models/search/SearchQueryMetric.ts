import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { SEARCH_ENTITY_TYPES } from './SearchDocument';

const COLLECTION = 'search_query_metrics';

const searchQueryMetricSchema = new Schema(
  {
    query: { type: String, required: true, trim: true, index: true },
    normalizedQuery: { type: String, required: true, trim: true, index: true },
    scope: { type: String, required: true, default: 'all', index: true },
    resultTotal: { type: Number, default: 0 },
    fallbackUsed: { type: Boolean, default: false, index: true },
    fallbackStrategy: { type: String, trim: true },
    suggestedQuery: { type: String, trim: true },
    topEntityTypes: {
      type: [
        new Schema(
          {
            entityType: { type: String, enum: SEARCH_ENTITY_TYPES, required: true },
            count: { type: Number, default: 0 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

searchQueryMetricSchema.index({ createdAt: -1, scope: 1 });
searchQueryMetricSchema.index({ normalizedQuery: 1, createdAt: -1 });

export type SearchQueryMetricDocument = InferSchemaType<typeof searchQueryMetricSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SearchQueryMetricModel =
  (mongoose.models.SearchQueryMetric as mongoose.Model<SearchQueryMetricDocument>) ||
  mongoose.model<SearchQueryMetricDocument>(
    'SearchQueryMetric',
    searchQueryMetricSchema,
    COLLECTION,
  );
