import { Star } from 'lucide-react';

import type { ProductReviewStats } from '../data';

type ProductRatingSummaryProps = {
  reviewStats?: ProductReviewStats;
};

const STARS = [5, 4, 3, 2, 1] as const;
const faNumber = (value: number) => value.toLocaleString('fa-IR');

/** Average score and the published review counts grouped by star rating. */
export default function ProductRatingSummary({ reviewStats }: ProductRatingSummaryProps) {
  const breakdown = reviewStats?.ratingBreakdown;
  if (!reviewStats || !breakdown) return null;

  const counted = STARS.reduce((sum, star) => sum + (breakdown[star] ?? 0), 0);
  if (counted === 0) return null;

  return (
    <div className="flex flex-col gap-5 rounded-xl bg-muted p-4 sm:flex-row sm:items-center md:p-5">
      <div className="flex shrink-0 flex-col items-center sm:min-w-[116px]">
        <div className="flex items-center gap-1">
          <Star aria-hidden="true" className="size-[26px] fill-warning text-warning" />
          <span className="text-[30px] font-black leading-[1.1] text-foreground">
            {reviewStats.averageRating.toLocaleString('fa-IR', {
              maximumFractionDigits: 1,
              minimumFractionDigits: 1,
            })}
          </span>
        </div>
        <span className="mt-1 text-[12.5px] text-muted-foreground">
          از {faNumber(reviewStats.total)} نظر
        </span>
      </div>

      <div className="flex w-full min-w-0 flex-1 flex-col gap-2">
        {STARS.map((star) => {
          const count = breakdown[star] ?? 0;
          const percent = Math.round((count / counted) * 100);
          return (
            <div key={star} className="flex items-center gap-2">
              <span className="w-4 text-center text-xs text-muted-foreground">
                {faNumber(star)}
              </span>
              <div
                role="img"
                aria-label={`${faNumber(star)} ستاره: ${faNumber(count)} نظر (${faNumber(percent)} درصد)`}
                className="h-[7px] flex-1 overflow-hidden rounded-full bg-border"
              >
                <div
                  className="h-full rounded-full bg-warning transition-[width] duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span className="w-[34px] text-end text-[11.5px] tabular-nums text-muted-foreground">
                {faNumber(count)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
