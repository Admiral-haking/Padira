'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import AutoAwesomeRoundedIcon from '@mui/icons-material/AutoAwesomeRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import ReportProblemRoundedIcon from '@mui/icons-material/ReportProblemRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  Rating,
  Stack,
  Typography,
} from '@mui/material';

import type { ProductDetailData, ProductReview, ProductReviewStats } from '../data';
import { formatReviewDate } from './view-client-helpers';
import ProductRatingSummary from './ProductRatingSummary';
import ReviewHelpfulButton from './ReviewHelpfulButton';

type ProductReviewsProps = {
  reviews: ProductReview[];
  reviewStats?: ProductReviewStats;
  reviewSummary?: ProductDetailData['reviewSummary'];
};

type ReviewFilter = 'all' | 'verified' | 'with-comment' | 'digikala' | 'with-media';
type ReviewSort = 'helpful' | 'newest' | 'highest';

const REVIEWS_PER_PAGE = 5;
const COLLAPSED_COMMENT_LENGTH = 260;

function ReviewSummaryCard({
  summary,
}: {
  summary: NonNullable<ProductDetailData['reviewSummary']>;
}) {
  return (
    <Box
      sx={{
        mb: 2,
        p: { xs: 2, sm: 2.5 },
        borderRadius: 3,
        border: '1px solid',
        borderColor: 'primary.light',
        background:
          'linear-gradient(135deg, rgba(var(--mui-palette-primary-mainChannel) / 0.10), rgba(var(--mui-palette-secondary-mainChannel) / 0.08))',
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ mb: 1.25 }}>
        <Box
          aria-hidden
          sx={{
            width: 34,
            height: 34,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            color: 'primary.contrastText',
            bgcolor: 'primary.main',
          }}
        >
          <AutoAwesomeRoundedIcon fontSize="small" />
        </Box>
        <Box>
          <Typography variant="subtitle1" fontWeight={800}>
            خلاصه دیدگاه‌های خریدارها
          </Typography>
          <Typography variant="caption" color="text.secondary">
            تولید شده با هوش مصنوعی
          </Typography>
        </Box>
      </Stack>

      <Typography variant="body2" sx={{ lineHeight: 1.9 }}>
        {summary.text}
      </Typography>

      {summary.positives.length || summary.concerns.length ? (
        <Stack direction="row" gap={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
          {summary.positives.map((item) => (
            <Chip
              key={`positive-${item}`}
              size="small"
              color="success"
              variant="outlined"
              icon={<CheckCircleRoundedIcon />}
              label={item}
            />
          ))}
          {summary.concerns.map((item) => (
            <Chip
              key={`concern-${item}`}
              size="small"
              color="warning"
              variant="outlined"
              icon={<ReportProblemRoundedIcon />}
              label={item}
            />
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}

function AddReviewCard() {
  return (
    <Stack
      alignItems="center"
      justifyContent="space-between"
      gap={2}
      sx={{
        width: { xs: '100%', lg: 512 },
        minHeight: 160,
        p: 2,
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1.5,
        bgcolor: { xs: 'background.paper', lg: 'grey.100' },
        textAlign: 'center',
      }}
    >
      <Box>
        <Typography sx={{ fontSize: 15, fontWeight: 600 }}>شما هم تجربه‌تان را بنویسید</Typography>
        <Typography sx={{ mt: 0.5, fontSize: 13, color: 'text.secondary' }}>
          پس از تحویل سفارش، فرم ثبت نظر از بخش سفارش‌ها در دسترس است.
        </Typography>
      </Box>
      <Button
        component={Link}
        href="/orders"
        variant="contained"
        sx={{ width: '100%', height: 48 }}
      >
        ثبت نظر برای خریدها
      </Button>
    </Stack>
  );
}

function ReviewSortChips({
  sort,
  onSort,
}: {
  sort: ReviewSort;
  onSort: (sort: ReviewSort) => void;
}) {
  return (
    <Stack direction="row" gap={1} flexWrap="wrap">
      <Chip
        size="small"
        variant={sort === 'helpful' ? 'filled' : 'outlined'}
        icon={<FilterListRoundedIcon />}
        label="مفیدترین"
        onClick={() => onSort('helpful')}
        clickable
      />
      <Chip
        size="small"
        variant={sort === 'newest' ? 'filled' : 'outlined'}
        label="جدیدترین"
        onClick={() => onSort('newest')}
        clickable
      />
      <Chip
        size="small"
        variant={sort === 'highest' ? 'filled' : 'outlined'}
        label="بالاترین امتیاز"
        onClick={() => onSort('highest')}
        clickable
      />
    </Stack>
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
  const digikalaCount =
    reviewStats?.digikalaCount ?? reviews.filter((review) => review.source === 'digikala').length;
  const withMediaCount = reviews.filter((review) => review.hasMedia).length;
  const usefulFilter = (count: number) => count > 0 && count < reviews.length;
  if (![verifiedCount, withCommentCount, digikalaCount, withMediaCount].some(usefulFilter)) {
    return null;
  }

  return (
    <Stack direction="row" gap={1} flexWrap="wrap">
      <Chip
        size="small"
        variant={filter === 'all' ? 'filled' : 'outlined'}
        label={`همه ${reviews.length.toLocaleString('fa-IR')}`}
        onClick={() => onFilter('all')}
        clickable
      />
      {usefulFilter(verifiedCount) ? (
        <Chip
          size="small"
          variant={filter === 'verified' ? 'filled' : 'outlined'}
          icon={<VerifiedRoundedIcon />}
          label={`خریدار تاییدشده ${verifiedCount.toLocaleString('fa-IR')}`}
          onClick={() => onFilter('verified')}
          clickable
        />
      ) : null}
      {usefulFilter(withCommentCount) ? (
        <Chip
          size="small"
          variant={filter === 'with-comment' ? 'filled' : 'outlined'}
          label={`دارای متن ${withCommentCount.toLocaleString('fa-IR')}`}
          onClick={() => onFilter('with-comment')}
          clickable
        />
      ) : null}
      {usefulFilter(digikalaCount) ? (
        <Chip
          size="small"
          variant={filter === 'digikala' ? 'filled' : 'outlined'}
          label={`دیجی‌کالا ${digikalaCount.toLocaleString('fa-IR')}`}
          onClick={() => onFilter('digikala')}
          clickable
        />
      ) : null}
      {usefulFilter(withMediaCount) ? (
        <Chip
          size="small"
          variant={filter === 'with-media' ? 'filled' : 'outlined'}
          icon={<ImageOutlinedIcon />}
          label={`دارای عکس ${withMediaCount.toLocaleString('fa-IR')}`}
          onClick={() => onFilter('with-media')}
          clickable
        />
      ) : null}
    </Stack>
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
    isLong && !expanded ? `${comment.slice(0, COLLAPSED_COMMENT_LENGTH).trim()}...` : comment;

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2.5,
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        boxShadow: '0 12px 30px rgba(15, 23, 42, 0.04)',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        flexWrap="wrap"
      >
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
          <Typography fontWeight={700}>{review.author ?? 'خریدار تایید شده'}</Typography>
          {review.variantSummary ? (
            <Chip size="small" variant="outlined" label={review.variantSummary} />
          ) : null}
          {review.verifiedPurchase ? (
            <Chip size="small" color="success" variant="outlined" label="خریدار تاییدشده" />
          ) : null}
          {review.source === 'digikala' ? (
            <Chip size="small" color="warning" variant="outlined" label="دیجی‌کالا" />
          ) : null}
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {formatReviewDate(review.createdAt)}
        </Typography>
      </Stack>

      <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1 }} flexWrap="wrap">
        <Rating value={review.rating ?? 0} precision={0.5} readOnly size="small" />
        <Typography variant="body2" color="text.secondary">
          {typeof review.rating === 'number' ? review.rating.toFixed(1) : review.rating}
        </Typography>
      </Stack>

      {comment ? (
        <>
          <Typography variant="body2" sx={{ mt: 1.5, lineHeight: 1.9 }}>
            {displayComment}
          </Typography>
          {isLong ? (
            <Button
              size="small"
              sx={{ mt: 0.75, px: 0 }}
              onClick={() => onToggleComment(review.id)}
            >
              {expanded ? 'بستن متن' : 'ادامه نظر'}
            </Button>
          ) : null}
        </>
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          این خریدار فقط امتیاز ثبت کرده است.
        </Typography>
      )}

      <ReviewHelpfulButton reviewId={review.id} initialCount={review.helpfulCount ?? 0} />
    </Box>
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
      if (filter === 'digikala') return review.source === 'digikala';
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
        disableGutters
        elevation={0}
        id="product-reviews"
        sx={{
          mt: { xs: 1.5, md: 2 },
          borderRadius: 1.5,
          border: '1px dashed',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          '&::before': { display: 'none' },
        }}
      >
        <AccordionSummary
          expandIcon={<ExpandMoreRoundedIcon />}
          sx={{ px: { xs: 1.5, sm: 2 }, minHeight: 48 }}
        >
          <Typography id="product-reviews-title" component="h2" variant="h6" fontWeight={700}>
            نظر خریداران
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ px: { xs: 1.5, sm: 2 }, pt: 0, pb: 1.5 }}>
          <Stack spacing={2} alignItems="center">
            <Typography color="text.secondary">
              هنوز نظری ثبت نشده است. اولین تجربه خرید این محصول را شما ثبت کنید.
            </Typography>
            <AddReviewCard />
          </Stack>
        </AccordionDetails>
      </Accordion>
    );
  }

  return (
    <Accordion
      disableGutters
      elevation={0}
      id="product-reviews"
      sx={{
        mt: { xs: 1.5, md: 2 },
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        '&::before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRoundedIcon />}
        sx={{ px: { xs: 1.5, md: 2 }, minHeight: 48 }}
      >
        <Stack spacing={0.5}>
          <Typography id="product-reviews-title" component="h2" variant="h6" fontWeight={700}>
            نظر خریداران
          </Typography>
          {reviewStats ? (
            <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
              <Rating value={reviewStats.averageRating} precision={0.5} readOnly />
              <Typography variant="body2" color="text.secondary">
                {reviewStats.averageRating.toFixed(1)} از {reviewStats.total} نظر
              </Typography>
            </Stack>
          ) : null}
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 1.5, md: 2 }, pt: 0, pb: 1.5 }}>
        <Stack spacing={1}>
          {/* Star histogram first — Digikala leads the reviews block with the
              distribution, so a shopper sees the shape of the ratings before
              reading any individual one. */}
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
            <Box
              sx={{
                p: 2,
                borderRadius: 2,
                border: '1px dashed',
                borderColor: 'divider',
                bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.03)',
              }}
            >
              <Typography variant="body2" color="text.secondary">
                برای این فیلتر نظری پیدا نشد. فیلتر دیگری را انتخاب کنید.
              </Typography>
            </Box>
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
            <Stack direction="row" justifyContent="center" gap={1} sx={{ mt: 2 }}>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((item) => (
                <Button
                  key={item}
                  variant={item === page ? 'contained' : 'outlined'}
                  onClick={() => setPage(item)}
                  aria-current={item === page ? 'page' : undefined}
                  sx={{ minWidth: 48, width: 48, height: 48, p: 0, borderRadius: 1 }}
                >
                  {item.toLocaleString('fa-IR')}
                </Button>
              ))}
            </Stack>
          ) : null}

          <AddReviewCard />
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
