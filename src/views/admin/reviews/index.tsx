'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useState } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import {
  TableContainer,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  Rating,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  Typography,
} from '@mui/material';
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
  source?: 'site' | 'digikala';
  sourceReviewId?: string;
  sourceMeta?: {
    digikalaProductId?: number;
    buyer?: boolean;
    recommendation?: string;
  };
  orderNumber?: string;
  createdAt?: string | null;
  publishedAt?: string | null;
};

type ImportResponse = {
  data?: {
    scannedProducts: number;
    imported: number;
    skipped: number;
    totalFetched: number;
    failedProducts: Array<{ digikalaProductId: number; message: string }>;
  };
  error?: unknown;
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
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return DATE_FORMATTER.format(parsed);
}

function ReviewsHeader({
  status,
  onStatusChange,
}: {
  status: 'all' | 'pending' | 'published';
  onStatusChange: (status: 'all' | 'pending' | 'published') => void;
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="space-between"
      gap={2}
      flexWrap="wrap"
    >
      <Box>
        <Typography variant="h6" fontWeight={700}>
          مدیریت نظرات خریداران
        </Typography>
        <Typography variant="body2" color="text.secondary">
          ورود، بازبینی و انتشار نظرات ثبت‌شده برای محصولات.
        </Typography>
      </Box>
      <Tabs
        value={status}
        onChange={(_e, val) => onStatusChange(val as 'all' | 'pending' | 'published')}
      >
        <Tab label="همه" value="all" />
        <Tab label="در انتظار" value="pending" />
        <Tab label="منتشر شده" value="published" />
      </Tabs>
    </Stack>
  );
}

function ImportResultAlert({ result }: { result: ImportResponse['data'] | null }) {
  if (!result) return null;
  return (
    <Alert severity={result.failedProducts.length > 0 ? 'warning' : 'success'} sx={{ mb: 2 }}>
      {`نتیجه دریافت: ${result.imported.toLocaleString('fa-IR')} نظر جدید، ${result.skipped.toLocaleString('fa-IR')} مورد تکراری/نامعتبر، از ${result.scannedProducts.toLocaleString('fa-IR')} کالا.`}
      {result.failedProducts.length > 0 ? (
        <Box component="span" sx={{ display: 'block', mt: 0.75 }}>
          {`خطا برای ${result.failedProducts.length.toLocaleString('fa-IR')} کالا. نمونه: کد ${result.failedProducts[0]?.digikalaProductId} - ${result.failedProducts[0]?.message}`}
        </Box>
      ) : null}
    </Alert>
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
    <TableRow hover>
      <TableCell>
        <Stack spacing={0.5}>
          <Link href={`/product/${item.productSlug}`} target="_blank">
            <Typography fontWeight={700}>{item.productTitle}</Typography>
          </Link>
          {item.variantSummary ? (
            <Typography variant="body2" color="text.secondary">
              {item.variantSummary}
            </Typography>
          ) : null}
          {item.orderNumber ? (
            <Typography variant="caption" color="text.secondary">
              سفارش {item.orderNumber}
            </Typography>
          ) : null}
          {item.source === 'digikala' ? (
            <Typography variant="caption" color="text.secondary">
              منبع: دیجی‌کالا
              {item.sourceMeta?.digikalaProductId
                ? ` - کد ${item.sourceMeta.digikalaProductId}`
                : ''}
            </Typography>
          ) : null}
        </Stack>
      </TableCell>
      <TableCell>
        <Stack direction="row" alignItems="center" gap={1}>
          <Rating value={item.rating} precision={0.5} readOnly size="small" />
          <Typography variant="body2">{item.rating.toFixed(1)}</Typography>
        </Stack>
      </TableCell>
      <TableCell sx={{ maxWidth: 320 }}>
        <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line' }}>
          {item.comment ?? 'متنی ثبت نشده است.'}
        </Typography>
      </TableCell>
      <TableCell>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Chip
            label={item.status === 'published' ? 'منتشر شده' : 'در انتظار'}
            color={item.status === 'published' ? 'success' : 'default'}
            size="small"
          />
          <Chip
            label={item.source === 'digikala' ? 'دیجی‌کالا' : 'سایت'}
            color={item.source === 'digikala' ? 'warning' : 'primary'}
            variant="outlined"
            size="small"
          />
        </Stack>
      </TableCell>
      <TableCell>
        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary">
            ایجاد: {formatDate(item.createdAt)}
          </Typography>
          {item.publishedAt ? (
            <Typography variant="caption" color="text.secondary">
              انتشار: {formatDate(item.publishedAt)}
            </Typography>
          ) : null}
        </Stack>
      </TableCell>
      <TableCell align="right">
        <Button variant="outlined" size="small" onClick={() => onToggleStatus(item)}>
          {item.status === 'published' ? 'لغو انتشار' : 'انتشار'}
        </Button>
      </TableCell>
    </TableRow>
  );
}

export default function ReviewsAdminView() {
  const [status, setStatus] = useState<'all' | 'pending' | 'published'>('pending');
  const [isImporting, setIsImporting] = useState(false);
  const [lastImport, setLastImport] = useState<ImportResponse['data'] | null>(null);
  const query = status === 'all' ? '' : `?status=${status}`;
  const { data, error, isLoading, mutate } = useRequestCache<ApiResponse['data']>(
    `/api/reviews${query}`,
    fetcher,
  );

  const handleImport = async () => {
    setIsImporting(true);
    try {
      const response = await axiosRequest('/api/reviews', {
        method: 'POST',
        credentials: 'include',
      });
      const json = (await response.json().catch(() => ({}))) as ImportResponse;
      if (!response.ok) {
        const message = (json as { error?: string })?.error ?? response.statusText;
        throw new Error(message || 'ورود نظرات انجام نشد');
      }
      toast.success(
        `ورود انجام شد: ${json.data?.imported ?? 0} جدید از ${json.data?.scannedProducts ?? 0} کالا`,
      );
      setLastImport(json.data ?? null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ورود نظرات انجام نشد');
    } finally {
      setIsImporting(false);
    }
  };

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
    <Card variant="outlined">
      <CardContent>
        <ReviewsHeader status={status} onStatusChange={setStatus} />

        <Divider sx={{ my: 2 }} />

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          gap={1.5}
          sx={{ mb: 2 }}
        >
          <Button variant="contained" onClick={() => void handleImport()} disabled={isImporting}>
            {isImporting ? 'در حال دریافت...' : 'دریافت همه نظرات دیجی‌کالا'}
          </Button>
          <Typography variant="body2" color="text.secondary">
            همه نظرات فعلی کالاهای متصل به دیجی‌کالا با منبع مشخص وارد و خودکار منتشر می‌شوند؛ تأیید
            دستی لازم نیست.
          </Typography>
        </Stack>

        <ImportResultAlert result={lastImport} />

        {error ? (
          <Alert severity="error">خطا در دریافت لیست نظرات</Alert>
        ) : isLoading ? (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress size={28} />
          </Box>
        ) : items.length === 0 ? (
          <Alert severity="info">نظر جدیدی یافت نشد.</Alert>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>محصول</TableCell>
                  <TableCell>امتیاز</TableCell>
                  <TableCell>متن</TableCell>
                  <TableCell>وضعیت</TableCell>
                  <TableCell>تاریخ</TableCell>
                  <TableCell align="right">اقدام</TableCell>
                </TableRow>
              </TableHead>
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
          </TableContainer>
        )}
      </CardContent>
    </Card>
  );
}
