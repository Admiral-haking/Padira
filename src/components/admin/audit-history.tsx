'use client';

import { Box, Chip, Divider, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import axios from 'axios';
import useRequestCache from '@/hooks/use-request-cache';

type AuditItem = {
  id: string;
  action: 'create' | 'update' | 'delete' | 'login' | 'logout' | 'publish' | 'other';
  entity: string;
  summary?: string;
  actorName?: string;
  actorPhone?: string;
  changes?: Array<{ field: string; before?: unknown; after?: unknown }>;
  metadata?: Record<string, unknown>;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  suspicious?: boolean;
  createdAt: string;
};

type AuditResponse = { data: AuditItem[] };

const actionLabels: Record<AuditItem['action'], string> = {
  create: 'افزودن',
  update: 'ویرایش',
  delete: 'حذف',
  login: 'ورود',
  logout: 'خروج',
  publish: 'انتشار',
  other: 'رویداد سیستمی',
};

const severityLabels = {
  low: 'کم',
  medium: 'متوسط',
  high: 'مهم',
  critical: 'بحرانی',
};

const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

async function fetcher(url: string): Promise<AuditResponse> {
  try {
    const { data } = await axios.get<AuditResponse>(url, { withCredentials: true });
    return data;
  } catch {
    throw new Error('دریافت تاریخچه فعالیت ناموفق بود.');
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'نامشخص' : dateFormatter.format(date);
}

const detailFieldLabels: Record<string, string> = {
  title: 'عنوان',
  slug: 'آدرسک',
  status: 'وضعیت',
  active: 'فعال بودن',
  price: 'قیمت',
  priceAmount: 'مبلغ قیمت',
  promotionPrice: 'قیمت تخفیفی',
  referencePrice: 'قیمت مرجع',
  inventory: 'موجودی',
  quantity: 'تعداد موجودی',
  stock: 'موجودی',
  roles: 'نقش‌ها',
  permissions: 'دسترسی‌ها',
  phone: 'شماره موبایل',
  fname: 'نام',
  lname: 'نام خانوادگی',
  route: 'مسیر',
  method: 'متد',
  productTitle: 'نام کالا',
  productSlug: 'آدرس کالا',
  productId: 'شناسه کالا',
  variantId: 'شناسه تنوع',
  variantSku: 'SKU تنوع',
  variantBarcode: 'بارکد تنوع',
  touchedFields: 'فیلدهای لمس‌شده',
  requestedUpdates: 'درخواست تغییر',
  service: 'سرویس',
  vendorId: 'فروشنده',
  dgkVariantId: 'شناسه تنوع دیجیکالا',
  dgkSellerStock: 'موجودی دیجیکالا',
  expectedSellerStock: 'موجودی مورد انتظار سیستم',
  siteAvailableStock: 'موجودی آزاد سایت',
  sellerReservation: 'رزرو فروشنده در دیجیکالا',
  marketplaceSellerStock: 'موجودی ثبت‌شده در دیجیکالا',
  previousCachedStock: 'آخرین موجودی کش‌شده',
  variantDisplayName: 'نام تنوع',
  source: 'منبع',
  before: 'قبل از تغییر',
  after: 'بعد از تغییر',
};

function humanFieldLabel(field: string): string {
  if (detailFieldLabels[field]) return detailFieldLabels[field];
  const normalized = field
    .replace(/\[(\d+)\]/g, ' $1 ')
    .replace(/[._-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim();
  return detailFieldLabels[normalized] ?? (normalized || field);
}

function formatValue(value: unknown): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'بله' : 'خیر';
  if (typeof value === 'number') return new Intl.NumberFormat('fa-IR').format(value);
  if (value instanceof Date) return formatDate(value.toISOString());
  if (Array.isArray(value)) {
    if (!value.length) return '—';
    return value.slice(0, 12).map(formatValue).join('، ');
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (!entries.length) return '—';
    return entries
      .slice(0, 8)
      .map(([key, item]) => `${humanFieldLabel(key)}: ${formatValue(item)}`)
      .join(' | ');
  }
  return String(value);
}

function describeChange(change: { field: string; before?: unknown; after?: unknown }) {
  if (change.field === 'dgkSellerStock') {
    return `موجودی ثبت‌شده در دیجی‌کالا از «${formatValue(change.before)}» به «${formatValue(change.after)}» تغییر کرده است.`;
  }
  const field = humanFieldLabel(change.field);
  const before = formatValue(change.before);
  const after = formatValue(change.after);
  if (before === '—' && after !== '—') return `${field} با مقدار «${after}» ثبت شد.`;
  if (before !== '—' && after === '—') return `${field} که قبلاً «${before}» بود حذف شد.`;
  if (before === after) return `${field} بدون تغییر قابل مشاهده ثبت شد.`;
  return `${field} از «${before}» به «${after}» تغییر کرد.`;
}

function metadataEntries(item: AuditItem) {
  return Object.entries(item.metadata ?? {})
    .filter(
      ([key, value]) =>
        value != null && value !== '' && !['imageUrl', 'actorAvatarUrl'].includes(key),
    )
    .map(([key, value]) => ({
      key,
      label: humanFieldLabel(key),
      value: formatValue(value),
    }));
}

export default function AuditHistory({
  entity,
  entityId,
  title = 'تاریخچه فعالیت',
}: {
  entity: string;
  entityId?: string | null;
  title?: string;
}) {
  const url =
    entityId && entityId.length > 0
      ? `/api/admin/audit-logs?entity=${encodeURIComponent(entity)}&entityId=${encodeURIComponent(
          entityId,
        )}&limit=10`
      : null;
  const { data, error, isLoading } = useRequestCache(url, fetcher, { revalidateOnFocus: false });
  const items = data?.data ?? [];

  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 3, border: 1, borderColor: 'divider' }}>
      <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      {isLoading ? <LinearProgress sx={{ mb: 1 }} /> : null}
      {error ? (
        <Typography variant="body2" color="error">
          {(error as Error).message}
        </Typography>
      ) : null}
      {!isLoading && items.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          فعالیتی ثبت نشده است.
        </Typography>
      ) : (
        <Stack spacing={1.25}>
          {items.map((item) => (
            <Box key={item.id} sx={{ borderBottom: 1, borderColor: 'divider', pb: 1.25 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Chip size="small" label={actionLabels[item.action]} />
                {item.severity ? (
                  <Chip
                    size="small"
                    label={severityLabels[item.severity]}
                    color={
                      item.severity === 'critical'
                        ? 'error'
                        : item.severity === 'high'
                          ? 'warning'
                          : 'default'
                    }
                    variant={item.suspicious ? 'filled' : 'outlined'}
                  />
                ) : null}
                <Typography variant="caption" color="text.secondary">
                  {formatDate(item.createdAt)}
                </Typography>
              </Stack>
              <Typography variant="body2" fontWeight={700} sx={{ mt: 0.75 }}>
                {item.summary || `${item.changes?.length ?? 0} تغییر`}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {item.actorName || 'نامشخص'}
                {item.actorPhone ? ` · ${item.actorPhone}` : ''}
              </Typography>
              {item.changes && item.changes.length > 0 ? (
                <Stack spacing={0.5} sx={{ mt: 1 }}>
                  {item.changes.slice(0, 8).map((change, index) => (
                    <Typography
                      key={`${item.id}-change-${index}`}
                      variant="caption"
                      color="text.secondary"
                    >
                      {describeChange(change)}
                    </Typography>
                  ))}
                </Stack>
              ) : null}
              {metadataEntries(item).length > 0 ? (
                <>
                  <Divider sx={{ my: 1 }} />
                  <Stack spacing={0.5}>
                    {metadataEntries(item)
                      .slice(0, 10)
                      .map((entry) => (
                        <Typography
                          key={`${item.id}-meta-${entry.key}`}
                          variant="caption"
                          color="text.secondary"
                        >
                          {entry.label}: {entry.value}
                        </Typography>
                      ))}
                  </Stack>
                </>
              ) : null}
            </Box>
          ))}
        </Stack>
      )}
    </Paper>
  );
}
