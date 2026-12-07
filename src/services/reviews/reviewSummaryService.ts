import { createHash } from 'crypto';
import { unstable_cache } from 'next/cache';

import { chatCompletionWithRetry } from '@/utils/ai-proxy';

export type ReviewSummaryInput = {
  productId: string;
  productTitle: string;
  reviews: Array<{
    rating: number;
    comment?: string;
    variantSummary?: string;
  }>;
};

export type ReviewSummary = {
  text: string;
  positives: string[];
  concerns: string[];
};

type ReviewSummaryPayload = {
  text?: unknown;
  positives?: unknown;
  concerns?: unknown;
};

const MAX_REVIEWS_FOR_AI = 18;
const MAX_COMMENT_LENGTH = 420;
const DEEPSEEK_TIMEOUT_MS = 12_000;

function cleanText(value: unknown, maxLength = 240): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function reviewSignature(input: ReviewSummaryInput): string {
  const source = input.reviews
    .map((review) =>
      [review.rating, cleanText(review.variantSummary, 80), cleanText(review.comment, 220)].join(
        '|',
      ),
    )
    .join('\n');
  return createHash('sha256').update(`${input.productId}\n${source}`).digest('hex').slice(0, 16);
}

function parseSummary(raw: string): ReviewSummary | null {
  try {
    const parsed = JSON.parse(raw) as ReviewSummaryPayload;
    const text = cleanText(parsed.text, 360);
    if (!text) return null;
    const positives = Array.isArray(parsed.positives)
      ? parsed.positives
          .map((item) => cleanText(item, 90))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    const concerns = Array.isArray(parsed.concerns)
      ? parsed.concerns
          .map((item) => cleanText(item, 90))
          .filter(Boolean)
          .slice(0, 3)
      : [];
    return { text, positives, concerns };
  } catch {
    return null;
  }
}

function buildPrompt(input: ReviewSummaryInput): string {
  const reviews = input.reviews
    .filter((review) => cleanText(review.comment).length > 0)
    .slice(0, MAX_REVIEWS_FOR_AI)
    .map((review, index) => ({
      n: index + 1,
      rating: review.rating,
      variant: cleanText(review.variantSummary, 100),
      comment: cleanText(review.comment, MAX_COMMENT_LENGTH),
    }));

  return JSON.stringify({
    task: 'summarize_product_customer_reviews',
    language: 'fa-IR',
    productTitle: input.productTitle,
    instructions:
      'بر اساس دیدگاه‌های خریداران، یک خلاصه کوتاه، دقیق و بی‌طرف بساز. اغراق نکن. فقط JSON معتبر برگردان.',
    outputSchema: {
      text: 'یک پاراگراف ۲ تا ۳ جمله‌ای',
      positives: ['حداکثر ۳ نکته مثبت کوتاه'],
      concerns: ['حداکثر ۳ نکته منفی یا ابهام کوتاه، اگر وجود دارد'],
    },
    reviews,
  });
}

const generateReviewSummaryCached = unstable_cache(
  async (input: ReviewSummaryInput, signature: string): Promise<ReviewSummary | null> => {
    const usableReviews = input.reviews.filter((review) => cleanText(review.comment).length > 0);
    if (usableReviews.length < 2) return null;

    try {
      const { data } = await chatCompletionWithRetry(
        {
          model: process.env.REVIEW_SUMMARY_DEEPSEEK_MODEL || 'deepseek-v4-flash',
          messages: [
            {
              role: 'system',
              content:
                'You summarize Persian customer reviews for ecommerce product pages. Return only valid compact JSON.',
            },
            { role: 'user', content: buildPrompt(input) },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.25,
        },
        {
          provider: 'deepseek',
          allowFallback: false,
          cacheKey: signature,
          cacheTask: 'review-summary',
          maxTokens: 700,
          cacheTtlSeconds: 60 * 60 * 24 * 14,
        },
      );
      const raw = String(data?.choices?.[0]?.message?.content ?? '').trim();
      return parseSummary(raw);
    } catch (error) {
      console.error('review summary generation failed', {
        productId: input.productId,
        signature,
        error,
      });
      return null;
    }
  },
  ['product-review-summary'],
  { revalidate: 60 * 60 * 24 },
);

export async function summarizeProductReviews(
  input: ReviewSummaryInput,
): Promise<ReviewSummary | null> {
  return generateReviewSummaryCached(input, reviewSignature(input));
}
