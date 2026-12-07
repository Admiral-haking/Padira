import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'brands';

/**
 * A brand with artwork.
 *
 * The catalogue already carries a free-text `brand` string on every product, and
 * that stays the source of truth for *which* products belong to a brand — this
 * model exists purely so an operator can attach a logo and control the order the
 * brands rail shows them in.
 *
 * `name` is therefore expected to match the product's `brand` value; that is what
 * links the two. It is stored trimmed and matched case-insensitively so "Nike"
 * and "nike " resolve to the same tile.
 */
const brandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    /** Lower-cased `name`, kept only so the unique index can be case-insensitive. */
    slug: { type: String, required: true, trim: true, lowercase: true },
    /** Optional: a brand with no logo falls back to a typographic tile. */
    mediaId: { type: Schema.Types.ObjectId, required: false },
    /** Lower sorts first; ties fall back to name. */
    position: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

brandSchema.index({ slug: 1 }, { unique: true });
brandSchema.index({ active: 1, position: 1, name: 1 });

brandSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret: any) => {
    if (ret._id instanceof mongoose.Types.ObjectId) {
      ret.id = ret._id.toString();
      ret._id = ret.id;
    }
    if (ret.mediaId instanceof mongoose.Types.ObjectId) {
      ret.mediaId = ret.mediaId.toString();
    }
  },
});

type BrandSchema = InferSchemaType<typeof brandSchema>;

export type BrandDocument = BrandSchema & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export const BrandModel =
  (mongoose.models[COLLECTION] as mongoose.Model<BrandDocument>) ??
  mongoose.model<BrandDocument>(COLLECTION, brandSchema, COLLECTION);

export default BrandModel;
