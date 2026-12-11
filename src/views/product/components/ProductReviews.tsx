'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  CircleCheck,
  Image as ImageIcon,
  ListFilter,
  Sparkles,
  Star,
  TriangleAlert,
} from 'lucide-react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import type { ProductDetailData, ProductReview, ProductReviewStats } from '../data';
import { formatReviewDate } from './view-client-helpers';
import ProductRatingSummary from './ProductRatingSummary';
import ReviewHelpfulButton from './ReviewHelpfulButton';

type ProductReviewsProps = {
  reviews: ProductReview[];
  reviewStats?: ProductReviewStats;
  reviewSummary?: ProductDetailData['reviewSummary'];
};

type ReviewFilter = 'all' | 'verified' | 'with-comment' | 'with-media';
type ReviewSort = 'helpful' | 'newest' | 'highest';

const REVIEWS_PER_PAGE = 5;
const COLLAPSED_COMMENT_LENGTH = 260;
const faNumber = (value: number) => value.toLocaleString('fa-IR');

function normalizedRating(rating: number | string | null | undefined): number {
  const parsed = typeof rating === 'number' ? rating : Number.parseFloat(String(rating ?? '0'));
  return Number.isFinite(parsed) ? Math.min(5, Math.max(0, parsed)) : 0;
}

function ReviewStars({
  rating,
  size = 'size-4',
}: {
  rating: number | string | null | undefined;
  size?: 'size-4' | 'size-5';
}) {
  const score = Math.round(normalizedRating(rating) * 2) / 2;
  const accessibleRating = normalizedRating(rating).toLocaleString('fa-IR', {
    maximumFractionDigits: 1,
  });

  return (
    <span
      role="img"
      aria-label={'امتیاز ' + accessibleRating + ' از ۵'}
      className="inline-flex shrink-0 items-center gap-0.5"
      dir="ltr"
    >
      {Array.from({ length: 5 }, (_, index) => {
        const filled = score >= index + 1;
        const halfFilled = !filled && score >= index + 0.5;

        return (
          <span key={index} className="relative inline-flex">
            <Star
              aria-hidden="true"
              className={size + ' ' + (filled ? 'fill-warning text-warning' : 'text-border')}
            />
            {halfFilled ? (
              <span className="absolute inset-y-0 left-0 w-1/2 overflow-hidden">
                <Star aria-hidden="true" className={size + ' fill-warning text-warning'} />
              </span>
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

function ReviewSummaryCard({
  summary,
}: {
  summary: NonNullable<ProductDetailData['reviewSummary']>;
}) {
  return (
    <Card className="mb-1 gap-0 rounded-2xl border-primary/20 bg-gradient-to-br from-primary/[0.08] via-card to-secondary/[0.08] py-0 shadow-none">
      <CardContent className="p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
            <Sparkles aria-hidden="true" className="size-[18px]" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold">خلاصه دیدگاه‌های خریدارها</h3>
            <p className="text-xs text-muted-foreground">تولید شده با هوش مصنوعی</p>
          </div>
        </div>

        <p className="text-sm leading-8 text-foreground">{summary.text}</p>

        {summary.positives.length || summary.concerns.length ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {summary.positives.map((item) => (
              <Badge
                key={'positive-' + item}
                variant="outline"
                className="gap-1.5 border-success/30 bg-success/[0.06] text-success"
              >
                <CircleCheck aria-hidden="true" />
                {item}
              </Badge>
            ))}
            {summary.concerns.map((item) => (
              <Badge
                key={'concern-' + item}
                variant="outline"
                className="gap-1.5 border-warning/40 bg-warning/[0.08] text-warning-foreground"
              >
                <TriangleAlert aria-hidden="true" />
                {item}
              </Badge>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function AddReviewCard() {
  return (
    <Card className="min-h-40 w-full max-w-lg items-center justify-between gap-4 rounded-2xl bg-muted/40 p-4 text-center shadow-none">
      <div>
        <h3 className="text-[15px] font-semibold">شما هم تجربه‌تان را بنویسید</h3>
        <p className="mt-1 text-[13px] leading-6 text-muted-foreground">
          پس از تحویل سفارش، فرم ثبت نظر از بخش سفارش‌ها در دسترس است.
        </p>
      </div>
      <Button asChild className="min-h-11 w-full font-bold">
        <Link href="/orders">ثبت نظر برای خریدها</Link>
      </Button>
    </Card>
  );
}

function ReviewSortChips({
  sort,
  onSort,
}: {
  sort: ReviewSort;
  onSort: (sort: ReviewSort) => void;
}) {
  const options: { value: ReviewSort; label: string }[] = [
    { value: 'helpful', label: 'مفیدترین' },
    { value: 'newest', label: 'جدیدترین' },
    { value: 'highest', label: 'بالاترین امتیاز' },
  ];

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="مرتب‌سازی دیدگاه‌ها">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={sort === option.value ? 'secondary' : 'outline'}
          aria-pressed={sort === option.value}
          onClick={() => onSort(option.value)}
          className="min-h-11 rounded-full px-3"
        >
          {option.value === 'helpful' ? <ListFilter aria-hidden="true" className="size-4" /> : null}
          {option.label}
        </Button>
      ))}
    </div>
  );
}

function ReviewFilterChips({
  filter,
  reviews,
  reviewStats,
  onFilter,
}: {
  filter: ReviewFilter;
  reviews: ProductReview[];
  reviewStats?: ProductReviewStats;
  onFilter: (filter: ReviewFilter) => void;
}) {
  const verifiedCount =
    reviewStats?.verifiedCount ?? reviews.filter((review) => review.verifiedPurchase).length;
  const withCommentCount =
    reviewStats?.withCommentCount ??
    reviews.filter((review) => Boolean(review.comment?.trim())).length;
  const withMediaCount = reviews.filter((review) => review.hasMedia).length;
  const usefulFilter = (count: number) => count > 0 && count < reviews.length;
  if (![verifiedCount, withCommentCount, withMediaCount].some(usefulFilter)) {
    return null;
  }

  const options: { value: ReviewFilter; label: string; icon?: React.ReactNode }[] = [
    { value: 'all', label: 'همه ' + faNumber(reviews.length) },
    ...(usefulFilter(verifiedCount)
      ? [
          {
            value: 'verified' as const,
            label: 'خریدار تاییدشده ' + faNumber(verifiedCount),
            icon: <BadgeCheck aria-hidden="true" className="size-4" />,
          },
        ]
      : []),
    ...(usefulFilter(withCommentCount)
      ? [{ value: 'with-comment' as const, label: 'دارای متن ' + faNumber(withCommentCount) }]
      : []),
    ...(usefulFilter(withMediaCount)
      ? [
          {
            value: 'with-media' as const,
            label: 'دارای عکس ' + faNumber(withMediaCount),
            icon: <ImageIcon aria-hidden="true" className="size-4" />,
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="فیلتر دیدگاه‌ها">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={filter === option.value ? 'secondary' : 'outline'}
          aria-pressed={filter === option.value}
          onClick={() => onFilter(option.value)}
          className="min-h-11 rounded-full px-3"
        >
          {option.icon}
          {option.label}
        </Button>
      ))}
    </div>
  );
}

function ReviewCard({
  review,
  expanded,
  onToggleComment,
}: {
  review: ProductReview;
  expanded: boolean;
  onToggleComment: (id: string) => void;
}) {
  const comment = review.comment?.trim() ?? '';
  const isLong = comment.length > COLLAPSED_COMMENT_LENGTH;
  const displayComment =
    isLong && !expanded ? comment.slice(0, COLLAPSED_COMMENT_LENGTH).trim() + '...' : comment;

  return (
    <Card className="gap-0 rounded-2xl border-border/80 py-0 shadow-[0_12px_30px_rgba(15,23,42,0.04)]">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-sm font-bold">{review.author ?? 'خریدار تایید شده'}</strong>
            {review.variantSummary ? (
              <Badge variant="outline" className="font-normal">
                {review.variantSummary}
              </Badge>
            ) : null}
            {review.verifiedPurchase ? (
              <Badge
                variant="outline"
                className="gap-1 border-success/30 bg-success/[0.06] text-success"
              >
                <BadgeCheck aria-hidden="true" />
                خریدار تاییدشده
              </Badge>
            ) : null}
          </div>
          <time className="text-xs text-muted-foreground">
            {formatReviewDate(review.createdAt)}
          </time>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ReviewStars rating={review.rating} />
          <span className="text-sm text-muted-foreground">
            {typeof review.rating === 'number' ? review.rating.toFixed(1) : review.rating}
          </span>
        </div>

        {comment ? (
          <>
            <p className="mt-3 text-sm leading-8 text-foreground">{displayComment}</p>
            {isLong ? (
              <Button
                type="button"
                size="sm"
                variant="link"
                onClick={() => onToggleComment(review.id)}
                className="mt-1 min-h-11 px-0 font-semibold"
              >
                {expanded ? 'بستن متن' : 'ادامه نظر'}
              </Button>
            ) : null}
          </>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">این خریدار فقط امتیاز ثبت کرده است.</p>
        )}

        <ReviewHelpfulButton reviewId={review.id} initialCount={review.helpfulCount ?? 0} />
      </CardContent>
    </Card>
  );
}

export default function ProductReviews({
  reviews,
  reviewStats,
  reviewSummary,
}: ProductReviewsProps) {
  const [page, setPage] = useState(1);
  const [expandedComments, setExpandedComments] = useState<Set<string>>(() => new Set());
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [sort, setSort] = useState<ReviewSort>('helpful');

  const hasReviews = reviews.length > 0;
  const filteredReviews = useMemo(() => {
    const base = reviews.filter((review) => {
      if (filter === 'verified') return review.verifiedPurchase;
      if (filter === 'with-comment') return Boolean(review.comment?.trim());
      if (filter === 'with-media') return review.hasMedia;
      return true;
    });

    return [...base].sort((a, b) => {
      if (sort === 'highest') return (b.rating ?? 0) - (a.rating ?? 0);
      if (sort === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      const helpfulDelta = (b.helpfulScore ?? 0) - (a.helpfulScore ?? 0);
      if (helpfulDelta !== 0) return helpfulDelta;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [filter, reviews, sort]);
  const pageCount = Math.max(1, Math.ceil(filteredReviews.length / REVIEWS_PER_PAGE));
  const visibleReviews = filteredReviews.slice(
    (page - 1) * REVIEWS_PER_PAGE,
    page * REVIEWS_PER_PAGE,
  );

  useEffect(() => setPage(1), [filter, sort]);
  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const toggleComment = (id: string) => {
    setExpandedComments((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!hasReviews) {
    return (
      <Accordion
        type="single"
        collapsible
        id="product-reviews"
        className="mt-3 rounded-2xl border border-dashed bg-card md:mt-4"
      >
        <AccordionItem value="reviews" className="border-0">
          <AccordionTrigger className="min-h-12 px-4 py-3 text-start hover:no-underline sm:px-5">
            <h2 id="product-reviews-title" className="text-base font-bold">
              نظر خریداران
            </h2>
          </AccordionTrigger>
          <AccordionContent className="px-4 sm:px-5">
            <div className="flex flex-col items-center gap-4">
              <p className="text-center text-sm text-muted-foreground">
                هنوز نظری ثبت نشده است. اولین تجربه خرید این محصول را شما ثبت کنید.
              </p>
              <AddReviewCard />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    );
  }

  return (
    <Accordion
      type="single"
      collapsible
      id="product-reviews"
      className="mt-3 rounded-2xl border bg-card md:mt-4"
    >
      <AccordionItem value="reviews" className="border-0">
        <AccordionTrigger className="min-h-12 px-4 py-3 text-start hover:no-underline md:px-5">
          <span className="flex min-w-0 flex-col gap-1">
            <h2 id="product-reviews-title" className="text-base font-bold">
              نظر خریداران
            </h2>
            {reviewStats ? (
              <span className="flex flex-wrap items-center gap-2">
                <ReviewStars rating={reviewStats.averageRating} size="size-5" />
                <span className="text-sm font-normal text-muted-foreground">
                  {reviewStats.averageRating.toFixed(1)} از {faNumber(reviewStats.total)} نظر
                </span>
              </span>
            ) : null}
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-4 md:px-5">
          <div className="flex flex-col gap-3">
            {/* Rating distribution comes before individual reviews, as in the
                existing storefront flow. */}
            <ProductRatingSummary reviewStats={reviewStats} />

            {reviews.length > 2 ? <ReviewSortChips sort={sort} onSort={setSort} /> : null}

            {reviewSummary ? <ReviewSummaryCard summary={reviewSummary} /> : null}

            <ReviewFilterChips
              filter={filter}
              reviews={reviews}
              reviewStats={reviewStats}
              onFilter={setFilter}
            />

            {visibleReviews.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-primary/[0.03] p-4">
                <p className="text-sm text-muted-foreground">
                  برای این فیلتر نظری پیدا نشد. فیلتر دیگری را انتخاب کنید.
                </p>
              </div>
            ) : null}

            {visibleReviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                expanded={expandedComments.has(review.id)}
                onToggleComment={toggleComment}
              />
            ))}

            {pageCount > 1 ? (
              <nav className="mt-1 flex justify-center gap-2" aria-label="صفحه‌بندی دیدگاه‌ها">
                {Array.from({ length: pageCount }, (_, index) => index + 1).map((item) => (
                  <Button
                    key={item}
                    type="button"
                    size="icon"
                    variant={item === page ? 'default' : 'outline'}
                    onClick={() => setPage(item)}
                    aria-current={item === page ? 'page' : undefined}
                    aria-label={'صفحه ' + faNumber(item)}
                    className="size-11 rounded-xl"
                  >
                    {faNumber(item)}
                  </Button>
                ))}
              </nav>
            ) : null}

            <AddReviewCard />
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
