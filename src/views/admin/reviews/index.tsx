'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Loader2, Star } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';

type ReviewItem = {
  id: string;
  productTitle: string;
  productSlug: string;
  variantSummary?: string;
  rating: number;
  comment?: string;
  status: 'pending' | 'published';
  orderNumber?: string;
  createdAt?: string | null;
  publishedAt?: string | null;
};

type ApiResponse = {
  data?: {
    items: ReviewItem[];
    total: number;
    page: number;
    pageSize: number;
  };
  error?: unknown;
};

const DATE_FORMATTER = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const fetcher = (url: string) =>
  axiosRequest(url, { credentials: 'include' }).then(async (res) => {
    const json = (await res.json().catch(() => ({}))) as ApiResponse;
    if (!res.ok) {
      const message = (json as { error?: string })?.error ?? res.statusText;
      throw new Error(message || 'خطا در دریافت داده‌ها');
    }
    return json.data ?? { items: [], total: 0, page: 1, pageSize: 20 };
  });

function formatDate(value?: string | null): string {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : DATE_FORMATTER.format(parsed);
}

function ReviewsHeader({
  status,
  onStatusChange,
}: {
  status: 'all' | 'pending' | 'published';
  onStatusChange: (status: 'all' | 'pending' | 'published') => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-lg font-bold">مدیریت نظرات خریداران</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          بازبینی و انتشار نظرات ثبت‌شده برای محصولات قنادی پادیرا.
        </p>
      </div>
      <Tabs value={status} onValueChange={(value) => onStatusChange(value as typeof status)}>
        <TabsList>
          <TabsTrigger value="all">همه</TabsTrigger>
          <TabsTrigger value="pending">در انتظار</TabsTrigger>
          <TabsTrigger value="published">منتشر شده</TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  );
}

function RatingStars({ rating }: { rating: number }) {
  const filled = Math.max(0, Math.min(5, Math.round(rating)));
  return (
    <span className="inline-flex items-center gap-0.5 text-warning" aria-label={`${rating} از ۵`}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star key={index} className="size-3.5" fill={index < filled ? 'currentColor' : 'none'} />
      ))}
      <span className="ms-1 text-sm text-foreground">{rating.toFixed(1)}</span>
    </span>
  );
}

function ReviewRow({
  item,
  onToggleStatus,
}: {
  item: ReviewItem;
  onToggleStatus: (review: ReviewItem) => void;
}) {
  return (
    <TableRow>
      <TableCell className="min-w-52">
        <div className="space-y-1">
          <Link
            href={`/product/${item.productSlug}`}
            target="_blank"
            className="font-semibold text-primary hover:underline"
          >
            {item.productTitle}
          </Link>
          {item.variantSummary ? (
            <p className="text-sm text-muted-foreground">{item.variantSummary}</p>
          ) : null}
          {item.orderNumber ? (
            <p className="text-xs text-muted-foreground">سفارش {item.orderNumber}</p>
          ) : null}
        </div>
      </TableCell>
      <TableCell>
        <RatingStars rating={item.rating} />
      </TableCell>
      <TableCell className="max-w-xs">
        <p className="whitespace-pre-line text-sm text-muted-foreground">
          {item.comment ?? 'متنی ثبت نشده است.'}
        </p>
      </TableCell>
      <TableCell>
        <Badge variant={item.status === 'published' ? 'default' : 'secondary'}>
          {item.status === 'published' ? 'منتشر شده' : 'در انتظار'}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>ایجاد: {formatDate(item.createdAt)}</p>
          {item.publishedAt ? <p>انتشار: {formatDate(item.publishedAt)}</p> : null}
        </div>
      </TableCell>
      <TableCell>
        <Button variant="outline" size="sm" onClick={() => onToggleStatus(item)}>
          {item.status === 'published' ? 'لغو انتشار' : 'انتشار'}
        </Button>
      </TableCell>
    </TableRow>
  );
}

export default function ReviewsAdminView() {
  const [status, setStatus] = useState<'all' | 'pending' | 'published'>('pending');
  const query = status === 'all' ? '' : `?status=${status}`;
  const { data, error, isLoading, mutate } = useRequestCache<ApiResponse['data']>(
    `/api/reviews${query}`,
    fetcher,
  );

  const handleToggleStatus = async (review: ReviewItem) => {
    const nextStatus = review.status === 'published' ? 'pending' : 'published';
    try {
      const response = await axiosRequest(`/api/reviews/${review.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        const message = (await response.text().catch(() => '')) || response.statusText;
        throw new Error(message || 'به‌روزرسانی انجام نشد');
      }
      toast.success('وضعیت نظر به‌روزرسانی شد.');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'به‌روزرسانی انجام نشد');
    }
  };

  const items = data?.items ?? [];

  return (
    <Card className="w-full">
      <CardContent className="space-y-5 pt-6">
        <ReviewsHeader status={status} onStatusChange={setStatus} />
        <Separator />

        {error ? (
          <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
            خطا در دریافت لیست نظرات
          </Alert>
        ) : isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="size-7 animate-spin text-primary" aria-label="در حال بارگذاری" />
          </div>
        ) : items.length === 0 ? (
          <Alert>نظر جدیدی یافت نشد.</Alert>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>محصول</TableHead>
                <TableHead>امتیاز</TableHead>
                <TableHead>متن</TableHead>
                <TableHead>وضعیت</TableHead>
                <TableHead>تاریخ</TableHead>
                <TableHead>اقدام</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <ReviewRow
                  key={item.id}
                  item={item}
                  onToggleStatus={(review) => void handleToggleStatus(review)}
                />
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
