import { Star } from 'lucide-react';
import Link from 'next/link';

import { Separator } from '@/components/ui/separator';
import type { ProductReviewStats } from '../data';

type ProductTitleBlockProps = {
  title: string;
  brand?: string;
  reviewStats?: ProductReviewStats;
  questionCount: number;
};

const faNumber = (value: number) => value.toLocaleString('fa-IR');

function StatDot() {
  return <span aria-hidden="true" className="size-[3px] rounded-full bg-muted-foreground/60" />;
}

/** Product name and links to the review and question sections. */
export default function ProductTitleBlock({
  title,
  brand,
  reviewStats,
  questionCount,
}: ProductTitleBlockProps) {
  const hasRating = Boolean(reviewStats && reviewStats.total > 0);

  return (
    <header className="space-y-3">
      {brand ? <p className="text-xs font-bold text-muted-foreground">{brand}</p> : null}

      <h1 className="text-sm font-semibold leading-[1.6] tracking-normal text-foreground md:text-base">
        {title}
      </h1>

      {hasRating || questionCount > 0 ? (
        <>
          <Separator className="my-1" />
          <div className="flex flex-wrap items-center gap-2">
            {hasRating && reviewStats ? (
              <>
                <Link
                  href="#product-reviews"
                  className="flex items-center gap-1 text-foreground no-underline hover:text-accent"
                >
                  <Star aria-hidden="true" className="size-[18px] fill-warning text-warning" />
                  <span className="text-[13px] font-bold">
                    {reviewStats.averageRating.toLocaleString('fa-IR', {
                      maximumFractionDigits: 1,
                      minimumFractionDigits: 1,
                    })}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    ({faNumber(reviewStats.total)} نظر)
                  </span>
                </Link>
                {questionCount > 0 ? <StatDot /> : null}
              </>
            ) : null}

            {questionCount > 0 ? (
              <Link
                href="#product-questions"
                className="text-[12.5px] font-semibold text-accent underline-offset-4 hover:underline"
              >
                {faNumber(questionCount)} پرسش و پاسخ
              </Link>
            ) : null}
          </div>
        </>
      ) : null}
    </header>
  );
}
