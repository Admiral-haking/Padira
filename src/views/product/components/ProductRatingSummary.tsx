import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Stack, Typography } from '@mui/material';

import type { ProductReviewStats } from '../data';

type ProductRatingSummaryProps = {
  reviewStats?: ProductReviewStats;
};

const STARS = [5, 4, 3, 2, 1] as const;
const faNumber = (value: number) => value.toLocaleString('fa-IR');

/**
 * Digikala's rating panel: the average on one side, a 5→1 star histogram on the
 * other.
 *
 * The bars read from `reviewStats.ratingBreakdown`, which is aggregated over every
 * published review — deriving it from the `reviews` array would silently cap the
 * counts at the 20 rows that page carries.
 */
export default function ProductRatingSummary({ reviewStats }: ProductRatingSummaryProps) {
  const breakdown = reviewStats?.ratingBreakdown;
  if (!reviewStats || !breakdown) return null;

  const counted = STARS.reduce((sum, star) => sum + (breakdown[star] ?? 0), 0);
  if (counted === 0) return null;

  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      gap={{ xs: 2, sm: 3 }}
      alignItems={{ sm: 'center' }}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 1, bgcolor: 'background.default' }}
    >
      <Stack alignItems="center" sx={{ flexShrink: 0, minWidth: { sm: 116 } }}>
        <Stack direction="row" alignItems="center" gap={0.5}>
          <StarRoundedIcon sx={{ fontSize: 26, color: 'warning.main' }} />
          <Typography sx={{ fontSize: 30, fontWeight: 900, lineHeight: 1.1 }}>
            {reviewStats.averageRating.toLocaleString('fa-IR', {
              maximumFractionDigits: 1,
              minimumFractionDigits: 1,
            })}
          </Typography>
        </Stack>
        <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.5 }}>
          از {faNumber(reviewStats.total)} نظر
        </Typography>
      </Stack>

      <Stack spacing={0.65} sx={{ flex: 1, minWidth: 0, width: '100%' }}>
        {STARS.map((star) => {
          const count = breakdown[star] ?? 0;
          const percent = Math.round((count / counted) * 100);
          return (
            <Stack key={star} direction="row" alignItems="center" gap={1}>
              <Typography
                sx={{ fontSize: 12, color: 'text.secondary', width: 16, textAlign: 'center' }}
              >
                {faNumber(star)}
              </Typography>
              <Box
                // The track is the accessible element; the fill is decorative.
                role="img"
                aria-label={`${faNumber(star)} ستاره: ${faNumber(count)} نظر (${faNumber(percent)} درصد)`}
                sx={{
                  flex: 1,
                  height: 7,
                  borderRadius: 4,
                  bgcolor: 'divider',
                  overflow: 'hidden',
                }}
              >
                <Box
                  sx={{
                    width: `${percent}%`,
                    height: '100%',
                    borderRadius: 4,
                    bgcolor: 'warning.main',
                    transition: 'width 320ms ease',
                  }}
                />
              </Box>
              <Typography
                sx={{
                  fontSize: 11.5,
                  color: 'text.secondary',
                  width: 34,
                  textAlign: 'end',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {faNumber(count)}
              </Typography>
            </Stack>
          );
        })}
      </Stack>
    </Stack>
  );
}
