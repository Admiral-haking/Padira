'use client';

import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Divider, Link as MuiLink, Stack, Typography } from '@mui/material';

import type { ProductReviewStats } from '../data';

type ProductTitleBlockProps = {
  title: string;
  brand?: string;
  reviewStats?: ProductReviewStats;
  questionCount: number;
};

const faNumber = (value: number) => value.toLocaleString('fa-IR');

/** Dot separator between the stat links, matching Digikala's stat row. */
function StatDot() {
  return (
    <Box
      aria-hidden
      component="span"
      sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled' }}
    />
  );
}

/**
 * Product name plus the rating / reviews / questions stat row.
 *
 * The heading is deliberately smaller than the old 32px h1: Digikala's PDP puts
 * its emphasis on the price and the CTA, and a title that shouts competes with
 * them. It stays an `h1` for document outline and SEO — only the visual size
 * changed.
 */
export default function ProductTitleBlock({
  title,
  brand,
  reviewStats,
  questionCount,
}: ProductTitleBlockProps) {
  const hasRating = Boolean(reviewStats && reviewStats.total > 0);

  return (
    <Stack component="header" spacing={1.25}>
      {brand ? (
        <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: 'text.secondary' }}>
          {brand}
        </Typography>
      ) : null}

      <Typography
        component="h1"
        sx={{
          fontSize: { xs: 14, md: 16 },
          fontWeight: 600,
          lineHeight: 1.6,
          letterSpacing: 0,
        }}
      >
        {title}
      </Typography>

      {hasRating || questionCount > 0 ? (
        <>
          <Divider sx={{ my: 0.25 }} />
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            {hasRating && reviewStats ? (
              <>
                <MuiLink href="#product-reviews" underline="none" color="inherit">
                  <Stack direction="row" alignItems="center" gap={0.5}>
                    <StarRoundedIcon sx={{ fontSize: 18, color: 'warning.main' }} />
                    <Typography component="span" sx={{ fontSize: 13, fontWeight: 700 }}>
                      {reviewStats.averageRating.toLocaleString('fa-IR', {
                        maximumFractionDigits: 1,
                        minimumFractionDigits: 1,
                      })}
                    </Typography>
                    <Typography component="span" sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                      ({faNumber(reviewStats.total)} نظر)
                    </Typography>
                  </Stack>
                </MuiLink>
                {questionCount > 0 ? <StatDot /> : null}
              </>
            ) : null}

            {questionCount > 0 ? (
              <MuiLink
                href="#product-questions"
                underline="hover"
                sx={{ fontSize: 12.5, color: 'info.main', fontWeight: 600 }}
              >
                {faNumber(questionCount)} پرسش و پاسخ
              </MuiLink>
            ) : null}
          </Stack>
        </>
      ) : null}
    </Stack>
  );
}
