import { Schema, model, models, type HydratedDocument, type Model, Types } from 'mongoose';

export interface CategorySchema {
  name: string;
  slug: string;
  parentId?: Types.ObjectId | null;
  path: string;
  ancestors: Types.ObjectId[];
  depth: number;
  position: number;
  isActive: boolean;
  /** Site keys this category is visible on (multi-site shared catalog). */
  sites: string[];
  seoTitle?: string;
  seoDescription?: string;
  imageId?: Types.ObjectId;
  mediaId?: Types.ObjectId;
  productTypeId?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type CategoryDocument = HydratedDocument<CategorySchema>;

const categorySchema = new Schema<CategorySchema>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    path: { type: String, required: true, unique: true },
    ancestors: { type: [Schema.Types.ObjectId], default: [] },
    depth: { type: Number, required: true },
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    // Site keys this category is visible on. Empty/absent = visible everywhere
    // (legacy/unscoped) until the multi-site backfill migration assigns it.
    sites: { type: [String], default: undefined },
    seoTitle: { type: String },
    seoDescription: { type: String },
    imageId: { type: Schema.Types.ObjectId },
    mediaId: { type: Schema.Types.ObjectId, ref: 'Media', default: undefined },
    productTypeId: { type: Schema.Types.ObjectId, ref: 'ProductType', default: undefined },
  },
  { timestamps: true },
);

categorySchema.index({ parentId: 1, slug: 1 }, { unique: true });
categorySchema.index({ sites: 1 });
categorySchema.index({ ancestors: 1 });
categorySchema.index({ parentId: 1, position: 1 });

const CategoryModel: Model<CategorySchema> =
  models.Category || model<CategorySchema>('Category', categorySchema);

export default CategoryModel;
