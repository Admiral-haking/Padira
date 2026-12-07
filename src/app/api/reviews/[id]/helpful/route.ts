import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { ProductReviewModel } from '@/business/model-access/reviews/ProductReview';
import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';

/**
 * Public "was this review helpful?" vote (backlog item 18).
 * Increments a persisted counter on the review. Repeat-vote protection is
 * handled client-side via localStorage; the endpoint only accepts a single
 * increment per call and only for already-published reviews.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  await connectMongoose();

  const review = await ProductReviewModel.findOneAndUpdate(
    { _id: id, status: 'published' },
    { $inc: { helpfulCount: 1 } },
    { new: true, projection: { helpfulCount: 1, productSlug: 1 } },
  ).lean();

  if (!review) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }

  if (review.productSlug) {
    void Promise.allSettled([
      revalidateTag(TAGS.PRODUCT(review.productSlug)),
      revalidatePath(`/product/${review.productSlug}`),
    ]);
  }

  return NextResponse.json({ data: { helpfulCount: review.helpfulCount ?? 0 } });
}
