import mongoose, { Schema, type InferSchemaType } from 'mongoose';
import { SITE_KEYS } from '@/services/settings/siteScope';

export const SEARCH_ENTITY_TYPES = ['product', 'blogPost', 'page', 'category'] as const;
export type SearchEntityType = (typeof SEARCH_ENTITY_TYPES)[number];

const searchDocumentSchema = new Schema(
  {
    entityType: { type: String, required: true, enum: SEARCH_ENTITY_TYPES, index: true },
    entityId: { type: Schema.Types.ObjectId, required: true },
    title: { type: String, required: true, trim: true },
    excerpt: { type: String },
    body: { type: String },
    url: { type: String, required: true },
    imageUrl: { type: String },
    keywords: { type: [String], default: [] },
    searchableText: { type: String, required: true },
    status: { type: String, required: true, index: true },
    publishedAt: { type: Date },
    sourceUpdatedAt: { type: Date },
    weight: { type: Number, default: 1 },
    // Site keys this entity is visible on (denormalized from Product/Category).
    // Absent/empty = visible on every site (blog posts, pages, legacy docs).
    sites: { type: [String], default: undefined },
    // Product-only commerce fields so the search page can sort by price/discount
    // without joining back to the products collection.
    //
    // `price`/`discountPercent` hold the BASE values. One index serves both
    // storefronts, and they price the shared catalog independently, so the
    // per-site numbers live in the maps below keyed by site key. Sorting stays
    // possible because a Mongoose Map stores as a plain sub-object, so
    // `sitePrices.saraye-hamid` is a normal indexable path.
    price: { type: Number },
    discountPercent: { type: Number },
    sitePrices: { type: Map, of: Number, default: undefined },
    siteDiscountPercent: { type: Map, of: Number, default: undefined },
    inStock: { type: Boolean },
  },
  { timestamps: true },
);

searchDocumentSchema.index({ entityType: 1, entityId: 1 }, { unique: true });
searchDocumentSchema.index({ status: 1, entityType: 1, weight: -1, publishedAt: -1 });
searchDocumentSchema.index({ sites: 1 });
for (const siteKey of Object.values(SITE_KEYS)) {
  searchDocumentSchema.index({ [`sitePrices.${siteKey}`]: 1 });
}
searchDocumentSchema.index({
  title: 'text',
  excerpt: 'text',
  body: 'text',
  keywords: 'text',
  searchableText: 'text',
});

export type SearchDocumentSchema = InferSchemaType<typeof searchDocumentSchema> & {
  _id: mongoose.Types.ObjectId;
};

const SearchDocumentModel =
  (mongoose.models.SearchDocument as mongoose.Model<SearchDocumentSchema>) ||
  mongoose.model<SearchDocumentSchema>('SearchDocument', searchDocumentSchema, 'search_documents');

export default SearchDocumentModel;
