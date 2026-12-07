import { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/business/model-access/catalog/Product';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import { ProductReviewModel } from '@/business/model-access/reviews/ProductReview';
import { axiosRequest } from '@/utils/axios-request';
import { jalaliToGregorian, toEnglishDigits } from '@/lib/jalali';

type DgkCommentItem = {
  id?: number;
  title?: string;
  body?: string;
  rate?: number;
  created_at?: string;
  user_name?: string;
  buyer?: boolean;
  is_buyer?: boolean;
  no_name?: boolean;
  is_anonymous?: boolean;
  recommend_to_others?: 'recommended' | 'not_recommended' | 'no_idea' | string;
};

type DgkCommentsResponse = {
  status?: number;
  data?: {
    comments?: DgkCommentItem[];
    pager?: {
      current_page?: number;
      total_pages?: number;
    };
  };
};

type ImportResult =
  | {
      ok: true;
      product: { id: string; slug: string; title: string; digikalaProductId: number };
      imported: number;
      skipped: number;
      totalFetched: number;
    }
  | {
      ok: false;
      reason: 'mapping_not_found' | 'product_not_found' | 'remote_error' | 'invalid_response';
      message: string;
    };

export type BulkImportResult =
  | {
      ok: true;
      scannedProducts: number;
      imported: number;
      skipped: number;
      totalFetched: number;
      autoPublishedExisting: number;
      failedProducts: Array<{ digikalaProductId: number; message: string }>;
    }
  | {
      ok: false;
      reason: 'mapping_not_found';
      message: string;
    };

function normalizeComment(text?: string): string | undefined {
  if (typeof text !== 'string') return undefined;
  const normalized = text.replace(/\r\n/g, '\n').trim();
  return normalized || undefined;
}

function toAuthorName(comment: DgkCommentItem): string | undefined {
  if (comment.no_name || comment.is_anonymous) {
    return 'کاربر دیجی‌کالا';
  }
  const name = typeof comment.user_name === 'string' ? comment.user_name.trim() : '';
  return name || 'کاربر دیجی‌کالا';
}

const JALALI_MONTHS: Record<string, number> = {
  فروردین: 1,
  اردیبهشت: 2,
  خرداد: 3,
  تیر: 4,
  مرداد: 5,
  شهریور: 6,
  مهر: 7,
  آبان: 8,
  آذر: 9,
  دی: 10,
  بهمن: 11,
  اسفند: 12,
};

export function parseDgkCommentDate(value?: string): Date | undefined {
  if (!value || typeof value !== 'string') return undefined;
  const raw = toEnglishDigits(value).replace(/\s+/g, ' ').trim();
  if (!raw) return undefined;

  const direct = new Date(raw);
  if (!Number.isNaN(direct.getTime())) return direct;

  const jalali = raw.match(/^(\d{1,2})\s+([^\s]+)\s+(\d{4})$/);
  if (!jalali) return undefined;

  const day = Number(jalali[1]);
  const month = JALALI_MONTHS[jalali[2]];
  const year = Number(jalali[3]);
  if (!month || !Number.isFinite(day) || !Number.isFinite(year)) return undefined;

  const [gy, gm, gd] = jalaliToGregorian(year, month, day);
  const date = new Date(Date.UTC(gy, gm - 1, gd));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toLineKey(digikalaProductId: number, reviewId: string): string {
  return `dgk:${digikalaProductId}:${reviewId}`;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^$\{}()|[\]\\]/g, '\\$&');
}

function buildDgkSlugPattern(productId: number): RegExp {
  return new RegExp('^' + escapeRegex(String(productId)) + '(?:-|$)', 'i');
}

function extractDgkProductIdFromSlug(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{5,})(?:-|$)/);
  if (!match) return null;
  const productId = Number(match[1]);
  return Number.isFinite(productId) && productId > 0 ? productId : null;
}

async function fetchDigikalaCommentsPage(
  productId: number,
  page: number,
): Promise<DgkCommentsResponse> {
  const url = new URL(`https://api.digikala.com/v1/product/${productId}/comments/`);
  if (page > 1) {
    url.searchParams.set('page', String(page));
  }
  const response = await axiosRequest(url.toString(), {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(
      `digikala_comments_fetch_failed:${response.status}${body ? `:${body.slice(0, 180)}` : ''}`,
    );
  }

  return (await response.json()) as DgkCommentsResponse;
}

async function resolveLocalProduct(digikalaProductId: number) {
  const linkedRows = await DgkVariantModel.find({ dgkProductId: digikalaProductId })
    .sort({ updatedAt: -1 })
    .lean();

  const productId =
    linkedRows.find((row) => row.productId)?.productId ??
    (await ProductModel.findOne({
      'variants._id': { $in: linkedRows.map((row) => row.variantId).filter(Boolean) },
    })
      .select({ _id: 1 })
      .lean()
      .then((product) => product?._id));

  const product = productId
    ? await ProductModel.findById(productId).select({ _id: 1, slug: 1, title: 1 }).lean()
    : await ProductModel.findOne({ slug: buildDgkSlugPattern(digikalaProductId) })
        .select({ _id: 1, slug: 1, title: 1 })
        .lean();

  if (!product) {
    return null;
  }

  return {
    id: String(product._id),
    objectId: new Types.ObjectId(String(product._id)),
    slug: product.slug,
    title: product.title,
  };
}

export async function importDigikalaReviewsForProduct(
  digikalaProductId: number,
): Promise<ImportResult> {
  await connectMongoose();

  const product = await resolveLocalProduct(digikalaProductId);
  if (!product) {
    return {
      ok: false,
      reason: 'mapping_not_found',
      message: 'برای این شناسه دیجی‌کالا، کالای متناظر در سایت پیدا نشد.',
    };
  }

  let firstPage: DgkCommentsResponse;
  try {
    firstPage = await fetchDigikalaCommentsPage(digikalaProductId, 1);
  } catch (error) {
    return {
      ok: false,
      reason: 'remote_error',
      message: error instanceof Error ? error.message : 'دریافت نظرات از دیجی‌کالا انجام نشد.',
    };
  }

  const firstComments = Array.isArray(firstPage.data?.comments)
    ? (firstPage.data?.comments ?? [])
    : null;
  if (!firstComments) {
    return {
      ok: false,
      reason: 'invalid_response',
      message: 'ساختار پاسخ نظرات دیجی‌کالا معتبر نبود.',
    };
  }

  const totalPages = Math.max(1, Number(firstPage.data?.pager?.total_pages ?? 1) || 1);
  const pages =
    totalPages > 1
      ? await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, index) =>
            fetchDigikalaCommentsPage(digikalaProductId, index + 2).catch(() => ({
              data: { comments: [] },
            })),
          ),
        )
      : [];

  const comments = [
    ...firstComments,
    ...pages.flatMap((page) =>
      Array.isArray(page.data?.comments) ? (page.data?.comments ?? []) : [],
    ),
  ];

  const existingIds = new Set(
    (
      await ProductReviewModel.find(
        {
          source: 'digikala',
          productId: product.objectId,
          sourceReviewId: {
            $in: comments.map((comment) => String(comment.id ?? '')).filter(Boolean),
          },
        },
        { sourceReviewId: 1 },
      ).lean()
    )
      .map((item) => item.sourceReviewId)
      .filter((value): value is string => typeof value === 'string' && value.length > 0),
  );

  const docs = comments
    .map((comment) => {
      const reviewId = String(comment.id ?? '').trim();
      if (!reviewId || existingIds.has(reviewId)) {
        return null;
      }

      const rawRating = Number(comment.rate ?? 0);
      if (!Number.isFinite(rawRating) || rawRating <= 0) {
        return null;
      }
      const rating = Math.min(5, Math.max(1, rawRating));

      const commentBody = normalizeComment(comment.body);
      const commentTitle = normalizeComment(comment.title);
      const mergedComment = [commentTitle, commentBody].filter(Boolean).join('\n\n') || undefined;
      const createdAt = parseDgkCommentDate(comment.created_at);

      return {
        source: 'digikala',
        sourceReviewId: reviewId,
        sourceMeta: {
          digikalaProductId,
          createdAt: comment.created_at ?? undefined,
          buyer: Boolean(comment.buyer ?? comment.is_buyer),
          recommendation: comment.recommend_to_others ?? undefined,
        },
        invoiceId: undefined,
        productId: product.objectId,
        productSlug: product.slug,
        productTitle: product.title,
        rating,
        comment: mergedComment,
        authorName: toAuthorName(comment),
        // This is a faithfully imported, attributed marketplace review rather
        // than untrusted public input. Publish it immediately so the operator
        // never has to approve old or newly-synced Digikala reviews one-by-one.
        status: 'published',
        publishedAt: createdAt ?? new Date(),
        lineKey: toLineKey(digikalaProductId, reviewId),
        createdAt,
        updatedAt: createdAt,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (docs.length > 0) {
    try {
      await ProductReviewModel.insertMany(docs, { ordered: false });
    } catch (error: any) {
      if (error?.code !== 11000 && error?.writeErrors?.some((item: any) => item?.code !== 11000)) {
        throw error;
      }
    }
  }

  return {
    ok: true,
    product: {
      id: product.id,
      slug: product.slug,
      title: product.title,
      digikalaProductId,
    },
    imported: docs.length,
    skipped: comments.length - docs.length,
    totalFetched: comments.length,
  };
}

export async function importAllDigikalaReviews(): Promise<BulkImportResult> {
  await connectMongoose();

  // Older imports predated the trusted-marketplace policy and were left pending.
  // Promote them once, preserving their original timestamp for transparent UI.
  const prior = await ProductReviewModel.updateMany({ source: 'digikala', status: 'pending' }, [
    { $set: { status: 'published', publishedAt: { $ifNull: ['$publishedAt', '$createdAt'] } } },
  ]);

  const rows = await DgkVariantModel.aggregate([
    {
      $match: {
        dgkProductId: { $gt: 0 },
        $or: [
          { productId: { $type: 'objectId' } },
          { variantId: { $type: 'objectId' } },
          // Only products that are actually linked to the local catalog are
          // import candidates. A barcode alone can be an unlinked seller row.
        ],
      },
    },
    { $sort: { updatedAt: -1 } },
    {
      $group: {
        _id: '$dgkProductId',
      },
    },
  ]);

  const digikalaProductIds = rows
    .map((item) => Number(item?._id))
    .filter((value) => Number.isFinite(value) && value > 0);

  const slugProducts = await ProductModel.find({ slug: /^(?:\d{5,}|digikala-[a-f0-9]{8})-/ })
    .select({ slug: 1 })
    .lean();
  slugProducts.forEach((product) => {
    const productId = extractDgkProductIdFromSlug(product.slug);
    if (productId) {
      digikalaProductIds.push(productId);
    }
  });
  const uniqueDigikalaProductIds = Array.from(new Set(digikalaProductIds));

  if (uniqueDigikalaProductIds.length === 0) {
    return {
      ok: false,
      reason: 'mapping_not_found',
      message: 'هیچ کالای متصل به دیجی‌کالا برای ورود نظرات پیدا نشد.',
    };
  }

  let imported = 0;
  let skipped = 0;
  let totalFetched = 0;
  const failedProducts: Array<{ digikalaProductId: number; message: string }> = [];

  for (const digikalaProductId of uniqueDigikalaProductIds) {
    const result = await importDigikalaReviewsForProduct(digikalaProductId);
    if (!result.ok) {
      failedProducts.push({
        digikalaProductId,
        message: result.message,
      });
      continue;
    }
    imported += result.imported;
    skipped += result.skipped;
    totalFetched += result.totalFetched;
  }

  return {
    ok: true,
    scannedProducts: uniqueDigikalaProductIds.length,
    imported,
    skipped,
    totalFetched,
    autoPublishedExisting: prior.modifiedCount,
    failedProducts,
  };
}
