'use client';

import { AlertCircle, CheckCircle2, ExternalLink, LoaderCircle, Star } from 'lucide-react';
import Link from 'next/link';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import type { useReviewPageController } from './index.review-page-controller';

type Model = ReturnType<typeof useReviewPageController>;

function ReviewRating({
  lineKey,
  value,
  disabled,
  onChange,
}: {
  lineKey: string;
  value: number;
  disabled: boolean;
  onChange: (rating: number) => void;
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="sr-only">امتیاز شما از یک تا پنج ستاره</legend>
      <div dir="ltr" className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((rating) => (
          <label key={rating} className="cursor-pointer rounded-sm p-0.5">
            <input
              className="peer sr-only"
              type="radio"
              name={`rating-${lineKey}`}
              value={rating}
              checked={value === rating}
              onChange={() => onChange(rating)}
              aria-label={`${rating} از ۵ ستاره`}
            />
            <Star
              aria-hidden="true"
              className={`size-6 transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ring ${
                rating <= value
                  ? 'fill-amber-400 text-amber-500'
                  : 'text-muted-foreground/50'
              }`}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function renderReviewPage(model: Model) {
  const {
    submitting,
    loading,
    verification,
    values,
    setValues,
    error,
    notice,
    hasEditableLines,
    hasRatedLines,
    handleLoad,
    handleSubmit,
  } = model;

  return (
    <main dir="rtl" className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:py-10">
      <Card className="overflow-hidden shadow-none">
        <CardHeader className="gap-2 border-b bg-muted/20 px-5 py-5 sm:px-7">
          <CardTitle className="text-xl font-black">ثبت نظر برای خرید شما</CardTitle>
          <CardDescription className="leading-6">
            محصولات خریداری‌شده را بررسی کنید و تجربه‌تان از کیفیت، بسته‌بندی و ارسال را بنویسید.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5 px-5 py-5 sm:px-7 sm:py-7">
          {loading ? (
            <Alert className="border-primary/20 bg-primary/[0.04] text-foreground">
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin text-primary" />
              <AlertDescription className="text-foreground">در حال بارگذاری اطلاعات…</AlertDescription>
            </Alert>
          ) : null}

          {error ? (
            <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
              <AlertCircle aria-hidden="true" className="size-4" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <AlertDescription className="text-foreground">{error}</AlertDescription>
                {!loading ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => void handleLoad()}>
                    تلاش دوباره
                  </Button>
                ) : null}
              </div>
            </Alert>
          ) : null}

          {notice ? (
            <Alert className="border-success/30 bg-success/10 text-foreground">
              <CheckCircle2 aria-hidden="true" className="size-4 text-success" />
              <AlertDescription className="text-foreground">{notice}</AlertDescription>
            </Alert>
          ) : null}

          <Separator />

          {verification ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">فاکتور {verification.invoiceNumber}</Badge>
                {verification.customerName ? (
                  <Badge variant="outline">{verification.customerName}</Badge>
                ) : null}
              </div>

              {verification.lines.length === 0 ? (
                <Alert className="border-primary/20 bg-primary/[0.04] text-foreground">
                  <AlertDescription className="text-foreground">
                    محصولی برای این فاکتور پیدا نشد.
                  </AlertDescription>
                </Alert>
              ) : (
                <>
                  <div className="space-y-3">
                    {verification.lines.map((line) => {
                      const value = values[line.lineKey] ?? { rating: 0, comment: '' };
                      return (
                        <article key={line.lineKey} className="rounded-xl border bg-card p-4 sm:p-5">
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                            <div className="min-w-0 space-y-1">
                              <h2 className="font-bold">{line.productTitle}</h2>
                              {line.variantSummary ? (
                                <p className="text-sm text-muted-foreground">
                                  گزینه: {line.variantSummary}
                                </p>
                              ) : null}
                              {line.sku ? (
                                <p className="text-xs text-muted-foreground">کد کالا: {line.sku}</p>
                              ) : null}
                            </div>
                            <Button asChild size="sm" variant="outline" className="shrink-0">
                              <Link
                                href={`/product/${line.productSlug}`}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                مشاهدهٔ محصول <ExternalLink aria-hidden="true" />
                              </Link>
                            </Button>
                          </div>

                          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                            <span className="text-sm font-bold">امتیاز شما</span>
                            <ReviewRating
                              lineKey={line.lineKey}
                              value={value.rating}
                              disabled={line.alreadyReviewed}
                              onChange={(rating) =>
                                setValues((prev) => ({
                                  ...prev,
                                  [line.lineKey]: {
                                    ...(prev[line.lineKey] ?? { rating: 0, comment: '' }),
                                    rating,
                                  },
                                }))
                              }
                            />
                            {line.alreadyReviewed ? (
                              <Badge className="border-success/30 bg-success/10 text-success">
                                ثبت شده
                              </Badge>
                            ) : null}
                          </div>

                          <label htmlFor={`review-${line.lineKey}`} className="mt-4 mb-2 block text-sm font-medium">
                            تجربهٔ شما
                          </label>
                          <Textarea
                            id={`review-${line.lineKey}`}
                            value={value.comment}
                            onChange={(event) =>
                              setValues((prev) => ({
                                ...prev,
                                [line.lineKey]: {
                                  ...(prev[line.lineKey] ?? { rating: 0, comment: '' }),
                                  comment: event.target.value,
                                },
                              }))
                            }
                            placeholder="دربارهٔ کیفیت، بسته‌بندی و تجربهٔ خرید بنویسید…"
                            rows={3}
                            disabled={line.alreadyReviewed}
                          />
                        </article>
                      );
                    })}
                  </div>

                  <div className="flex flex-col items-start gap-2">
                    <Button
                      type="button"
                      onClick={handleSubmit}
                      disabled={submitting || !hasEditableLines || !hasRatedLines}
                    >
                      {submitting ? 'در حال ارسال…' : 'ارسال نظرها'}
                    </Button>
                    {!hasEditableLines ? (
                      <p className="text-sm text-muted-foreground">نظری برای ثبت باقی نمانده است.</p>
                    ) : !hasRatedLines ? (
                      <p className="text-sm text-muted-foreground">
                        برای ارسال، حداقل به یک محصول امتیاز بدهید.
                      </p>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          ) : (
            <p className="text-sm leading-7 text-muted-foreground">
              در صورت معتبر بودن لینک، فهرست محصولاتی که خریداری کرده‌اید نمایش داده می‌شود.
            </p>
          )}

          <Separator />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild variant="outline">
              <Link href="/orders">سفارش‌های من</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href="/store">بازگشت به فروشگاه</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
