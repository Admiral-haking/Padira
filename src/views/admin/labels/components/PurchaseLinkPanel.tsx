'use client';

import { useEffect, useMemo, useState } from 'react';
import { Copy, Link2, LoaderCircle, Power, RotateCcw, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { copyTextToClipboard } from '@/utils/clipboard';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import type { LabelQueueItem, LabelVariantRow } from '../labels-types';

const GATEWAYS = [
  ['zarinpal', 'زرین‌پال'],
  ['snapppay', 'اسنپ‌پی'],
  ['digipay', 'دیجی‌پی'],
  ['azkivam', 'ازکی‌وام'],
  ['torob', 'ترب‌پی'],
] as const;

type SavedLink = {
  _id: string;
  name: string;
  slug: string;
  variants: { variantId: string; quantity: number }[];
  coupon?: string;
  gateway: string;
  source: string;
  medium: string;
  expiresAt?: string | null;
  active: boolean;
  clicks: number;
  createdAt: string;
  analytics?: { visits: number; sessions: number; orders: number; revenue: number };
};

function normalizeSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\u0600-\u06ff-]/gi, '');
}

export default function PurchaseLinkPanel({
  queue = [],
  items = [],
}: {
  queue?: LabelQueueItem[];
  items?: LabelVariantRow[];
}) {
  const allItems = useMemo(
    () =>
      [...items, ...queue.map(({ item }) => item)].filter(
        (item, index, all) => all.findIndex((x) => x.variantId === item.variantId) === index,
      ),
    [items, queue],
  );
  const [selected, setSelected] = useState<Record<string, number>>({});
  const [name, setName] = useState('');
  const [coupon, setCoupon] = useState('');
  const [gateway, setGateway] = useState('zarinpal');
  const [source, setSource] = useState('instagram');
  const [medium, setMedium] = useState('social');
  const [expiresAt, setExpiresAt] = useState('');
  const [saved, setSaved] = useState<SavedLink[]>([]);
  const [loading, setLoading] = useState(false);
  const selectedRows = allItems.filter((item) => selected[item.variantId]);
  const slug = normalizeSlug(name);
  const url = useMemo(() => {
    if (!selectedRows.length || typeof window === 'undefined') return '';
    const next = new URL('/cart', window.location.origin);
    next.searchParams.set('buy', selectedRows.map((item) => item.variantId).join(','));
    next.searchParams.set(
      'qty',
      selectedRows.map((item) => String(selected[item.variantId] || 1)).join(','),
    );
    if (coupon.trim()) next.searchParams.set('coupon', coupon.trim().toUpperCase());
    next.searchParams.set('gateway', gateway);
    if (slug) next.searchParams.set('utm_campaign', slug);
    if (source.trim()) next.searchParams.set('utm_source', source.trim().toLowerCase());
    if (medium.trim()) next.searchParams.set('utm_medium', medium.trim().toLowerCase());
    return next.toString();
  }, [coupon, gateway, medium, selected, selectedRows, slug, source]);

  async function loadSaved() {
    const response = await axiosRequest('/api/admin/campaign-links', {
      credentials: 'include',
      cache: 'no-store',
    });
    const body = await safeJson<{ data?: SavedLink[] }>(response);
    if (!response.ok) throw new Error('دریافت لینک‌ها ناموفق بود.');
    setSaved(body.data ?? []);
  }

  useEffect(() => {
    void loadSaved().catch(() => undefined);
  }, []);

  function toggle(id: string, checked: boolean) {
    setSelected((current) => {
      const next = { ...current };
      if (checked) next[id] = current[id] || 1;
      else delete next[id];
      return next;
    });
  }

  function reset() {
    setSelected({});
    setName('');
    setCoupon('');
    setExpiresAt('');
  }

  async function save() {
    if (!name.trim() || !selectedRows.length)
      return toast.error('نام کمپین و حداقل یک واریانت را وارد کنید.');
    setLoading(true);
    try {
      const response = await axiosRequest('/api/admin/campaign-links', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name,
          variants: selectedRows.map((item) => ({
            variantId: item.variantId,
            quantity: selected[item.variantId] || 1,
          })),
          coupon,
          gateway,
          source,
          medium,
          expiresAt: expiresAt || undefined,
        }),
      });
      const body = await safeJson<{ data?: SavedLink; error?: string }>(response);
      if (!response.ok || !body.data) throw new Error(body.error || 'ذخیره لینک ناموفق بود.');
      setSaved((current) => [body.data!, ...current]);
      toast.success('لینک کمپین ذخیره شد.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'ذخیره لینک ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }

  async function toggleSaved(id: string) {
    const response = await axiosRequest('/api/admin/campaign-links', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) return toast.error('تغییر وضعیت لینک ناموفق بود.');
    setSaved((current) =>
      current.map((row) => (row._id === id ? { ...row, active: !row.active } : row)),
    );
  }

  async function removeSaved(id: string) {
    if (!window.confirm('این لینک کمپین حذف شود؟')) return;
    const response = await axiosRequest(`/api/admin/campaign-links?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!response.ok) return toast.error('حذف لینک ناموفق بود.');
    setSaved((current) => current.filter((row) => row._id !== id));
  }

  function savedUrl(row: SavedLink) {
    if (typeof window === 'undefined') return '';
    return new URL(`/campaign/${encodeURIComponent(row.slug)}`, window.location.origin).toString();
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-xl border-border bg-card shadow-none">
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <div className="grid size-10 place-items-center rounded-lg bg-secondary/10 text-secondary">
              <Link2 aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-base">ساخت لینک کمپین</CardTitle>
              <CardDescription className="mt-1">
                چند واریانت را انتخاب کنید؛ لینک نهایی همه را با تعداد، کد تخفیف، منبع تبلیغ و درگاه
                به سبد اضافه می‌کند.
              </CardDescription>
            </div>
            <Badge variant={selectedRows.length ? 'secondary' : 'outline'}>
              {selectedRows.length.toLocaleString('fa-IR')} واریانت انتخاب شده
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="max-h-72 overflow-auto rounded-lg border border-border">
            {allItems.length ? (
              <div className="divide-y divide-border">
                {allItems.map((item) => (
                  <div
                    key={item.variantId}
                    className="flex flex-wrap items-center gap-3 p-3 transition-colors hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={Boolean(selected[item.variantId])}
                      aria-label={`انتخاب ${item.title}`}
                      onChange={(event) => toggle(item.variantId, event.target.checked)}
                    />
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        {item.colorName || 'بدون رنگ'} · {item.sku || item.barcode || 'بدون کد'}
                      </p>
                    </div>
                    {selected[item.variantId] ? (
                      <div className="flex items-center gap-2">
                        <Label htmlFor={`campaign-quantity-${item.variantId}`} className="text-xs">
                          تعداد
                        </Label>
                        <Input
                          id={`campaign-quantity-${item.variantId}`}
                          type="number"
                          min={1}
                          max={1000}
                          value={selected[item.variantId]}
                          onChange={(event) =>
                            setSelected((current) => ({
                              ...current,
                              [item.variantId]: Math.max(
                                1,
                                Math.min(1000, Number(event.target.value) || 1),
                              ),
                            }))
                          }
                          className="h-9 w-20"
                        />
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <Alert className="m-3 border-dashed bg-muted/30 text-muted-foreground">
                برای ساخت لینک، ابتدا کالا یا واریانت را جست‌وجو کنید.
              </Alert>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="campaign-link-name">نام کمپین</Label>
              <Input
                id="campaign-link-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="مثلاً تخفیف شب یلدا"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-link-expiry">زمان انقضا</Label>
              <Input
                id="campaign-link-expiry"
                type="datetime-local"
                dir="ltr"
                value={expiresAt}
                onChange={(event) => setExpiresAt(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-link-coupon">کد تخفیف</Label>
              <Input
                id="campaign-link-coupon"
                value={coupon}
                onChange={(event) => setCoupon(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-link-gateway">درگاه پرداخت</Label>
              <Select value={gateway} onValueChange={setGateway}>
                <SelectTrigger id="campaign-link-gateway" aria-label="درگاه پرداخت">
                  <SelectValue>
                    {GATEWAYS.find(([value]) => value === gateway)?.[1] ?? gateway}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {GATEWAYS.map(([value, title]) => (
                    <SelectItem key={value} value={value}>
                      {title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-link-source">منبع تبلیغ</Label>
              <Input
                id="campaign-link-source"
                value={source}
                onChange={(event) => setSource(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-link-medium">کانال</Label>
              <Input
                id="campaign-link-medium"
                value={medium}
                onChange={(event) => setMedium(event.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="campaign-link-preview">لینک آماده</Label>
            <Input
              id="campaign-link-preview"
              value={url}
              readOnly
              dir="ltr"
              className="font-mono text-xs"
              placeholder="پس از انتخاب واریانت، لینک اینجا ساخته می‌شود."
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={!url}
              onClick={() =>
                copyTextToClipboard(url)
                  .then(() => toast.success('لینک کپی شد.'))
                  .catch(() => toast.error('کپی ممکن نشد.'))
              }
            >
              <Copy aria-hidden="true" className="size-4" />
              کپی لینک
            </Button>
            <Button type="button" variant="outline" disabled={loading} onClick={() => void save()}>
              {loading ? (
                <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
              ) : (
                <Save aria-hidden="true" className="size-4" />
              )}
              ذخیره لینک
            </Button>
            <Button type="button" variant="ghost" onClick={reset}>
              <RotateCcw aria-hidden="true" className="size-4" />
              پاک‌سازی
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border bg-card shadow-none">
        <CardHeader>
          <CardTitle className="text-base">لینک‌های ذخیره‌شده</CardTitle>
          <CardDescription>لینک‌های فعال، غیرفعال و منقضی‌شده را کنترل کنید.</CardDescription>
        </CardHeader>
        <CardContent>
          <Separator className="mb-4" />
          {saved.length ? (
            <div className="space-y-3">
              {saved.map((row) => {
                const expired = Boolean(
                  row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now(),
                );
                return (
                  <article
                    key={row._id}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-muted/30 p-3 md:flex-row md:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold">{row.name}</h3>
                        <Badge
                          variant={expired ? 'destructive' : row.active ? 'secondary' : 'outline'}
                        >
                          {expired ? 'منقضی' : row.active ? 'فعال' : 'غیرفعال'}
                        </Badge>
                      </div>
                      <p className="text-xs leading-6 text-muted-foreground">
                        {row.variants.length.toLocaleString('fa-IR')} واریانت ·{' '}
                        {row.clicks.toLocaleString('fa-IR')} کلیک ·{' '}
                        {row.analytics?.visits?.toLocaleString('fa-IR') ?? '۰'} بازدید ·{' '}
                        {row.analytics?.orders?.toLocaleString('fa-IR') ?? '۰'} سفارش ·{' '}
                        {(row.analytics?.revenue ?? 0).toLocaleString('fa-IR')} تومان درآمد
                      </p>
                      <code dir="ltr" className="block truncate text-xs text-muted-foreground">
                        {savedUrl(row)}
                      </code>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          copyTextToClipboard(savedUrl(row)).then(() =>
                            toast.success('لینک کپی شد.'),
                          )
                        }
                      >
                        <Copy aria-hidden="true" className="size-4" />
                        کپی لینک
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={row.active ? 'غیرفعال کردن لینک' : 'فعال کردن لینک'}
                        title="تغییر وضعیت"
                        aria-pressed={row.active}
                        onClick={() => void toggleSaved(row._id)}
                      >
                        <Power
                          aria-hidden="true"
                          className={row.active ? 'text-emerald-600' : ''}
                        />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`حذف لینک ${row.name}`}
                        title="حذف"
                        onClick={() => void removeSaved(row._id)}
                      >
                        <Trash2 aria-hidden="true" className="text-destructive" />
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
              هنوز لینکی ذخیره نشده است.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
