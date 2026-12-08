'use client';

import axios from 'axios';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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

const severityLabels = { low: 'کم', medium: 'متوسط', high: 'مهم', critical: 'بحرانی' };
const severityClasses = {
  low: 'border-border bg-muted text-muted-foreground',
  medium: 'border-primary/30 bg-primary/10 text-foreground',
  high: 'border-warning/40 bg-warning/10 text-warning-foreground',
  critical: 'border-destructive/40 bg-destructive/10 text-destructive',
};

const dateFormatter = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });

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
  dgkVariantId: 'شناسه تنوع دیجی‌کالا',
  dgkSellerStock: 'موجودی دیجی‌کالا',
  expectedSellerStock: 'موجودی مورد انتظار سیستم',
  siteAvailableStock: 'موجودی آزاد سایت',
  sellerReservation: 'رزرو فروشنده در دیجی‌کالا',
  marketplaceSellerStock: 'موجودی ثبت‌شده در دیجی‌کالا',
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
  if (Array.isArray(value))
    return value.length ? value.slice(0, 12).map(formatValue).join('، ') : '—';
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return entries.length
      ? entries
          .slice(0, 8)
          .map(([key, item]) => `${humanFieldLabel(key)}: ${formatValue(item)}`)
          .join(' | ')
      : '—';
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
    .map(([key, value]) => ({ key, label: humanFieldLabel(key), value: formatValue(value) }));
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
      ? `/api/admin/audit-logs?entity=${encodeURIComponent(entity)}&entityId=${encodeURIComponent(entityId)}&limit=10`
      : null;
  const { data, error, isLoading } = useRequestCache(url, fetcher, { revalidateOnFocus: false });
  const items = data?.data ?? [];

  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? <div className="h-1 w-full animate-pulse rounded bg-primary/30" /> : null}
        {error ? (
          <Alert className="border-destructive/40 bg-destructive/10 text-destructive">
            {(error as Error).message}
          </Alert>
        ) : null}
        {!isLoading && items.length === 0 ? (
          <p className="text-sm text-muted-foreground">فعالیتی ثبت نشده است.</p>
        ) : (
          <div className="space-y-3">
            {items.map((item) => {
              const metadata = metadataEntries(item);
              return (
                <article
                  key={item.id}
                  className="space-y-2 border-b pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{actionLabels[item.action]}</Badge>
                    {item.severity ? (
                      <Badge variant="outline" className={severityClasses[item.severity]}>
                        {severityLabels[item.severity]}
                      </Badge>
                    ) : null}
                    <span className="text-xs text-muted-foreground">
                      {formatDate(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm font-bold">
                    {item.summary || `${item.changes?.length ?? 0} تغییر`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {item.actorName || 'نامشخص'}
                    {item.actorPhone ? ` · ${item.actorPhone}` : ''}
                  </p>
                  {item.changes?.length ? (
                    <div className="space-y-1">
                      {item.changes.slice(0, 8).map((change, index) => (
                        <p
                          key={`${item.id}-change-${index}`}
                          className="text-xs leading-6 text-muted-foreground"
                        >
                          {describeChange(change)}
                        </p>
                      ))}
                    </div>
                  ) : null}
                  {metadata.length ? (
                    <>
                      <Separator />
                      <div className="space-y-1">
                        {metadata.slice(0, 10).map((entry) => (
                          <p
                            key={`${item.id}-meta-${entry.key}`}
                            className="text-xs text-muted-foreground"
                          >
                            {entry.label}: {entry.value}
                          </p>
                        ))}
                      </div>
                    </>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
