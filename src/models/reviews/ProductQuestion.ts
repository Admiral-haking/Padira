import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'product_questions';

/**
 * Customer question-and-answer thread under a product (backlog item 19).
 * Questions arrive as `pending`, are moderated by staff, and become visible on
 * the product page only once `answered`.
 */
const productQuestionSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, required: true, index: true },
    productSlug: { type: String, required: true, trim: true },
    productTitle: { type: String, trim: true },
    question: { type: String, required: true, trim: true, maxlength: 600 },
    askerName: { type: String, trim: true, maxlength: 80 },
    phone: { type: String, trim: true },
    status: {
      type: String,
      enum: ['pending', 'answered', 'rejected'],
      default: 'pending',
      index: true,
    },
    answer: { type: String, trim: true, maxlength: 1500 },
    answeredAt: { type: Date },
    answeredBy: { type: Schema.Types.ObjectId },
    helpfulCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

productQuestionSchema.index({ productId: 1, status: 1, createdAt: -1 });

export type ProductQuestionDocument = InferSchemaType<typeof productQuestionSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const ProductQuestionModel =
  (mongoose.models.ProductQuestion as mongoose.Model<ProductQuestionDocument>) ||
  mongoose.model<ProductQuestionDocument>('ProductQuestion', productQuestionSchema, COLLECTION);
