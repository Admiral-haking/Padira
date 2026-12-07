'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Chip,
  Divider,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  ContentCopyRounded,
  DeleteOutlineRounded,
  LinkRounded,
  PowerSettingsNewRounded,
  RestartAltRounded,
  SaveRounded,
} from '@mui/icons-material';
import { toast } from 'sonner';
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
    <Stack spacing={2}>
      <Paper
        elevation={0}
        sx={{ p: { xs: 2, md: 3 }, border: 1, borderColor: 'divider', borderRadius: 1 }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <LinkRounded color="primary" />
            <Typography fontWeight={800}>ساخت لینک کمپین</Typography>
            <Chip
              size="small"
              label={`${selectedRows.length} واریانت انتخاب شده`}
              color={selectedRows.length ? 'primary' : 'default'}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            چند واریانت را انتخاب کنید؛ لینک نهایی همه را با تعداد، کد تخفیف، منبع تبلیغ و درگاه به
            سبد اضافه می‌کند.
          </Typography>
          <Stack
            spacing={0.5}
            sx={{
              maxHeight: 280,
              overflow: 'auto',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1,
              p: 1,
            }}
          >
            {allItems.map((item) => (
              <Stack key={item.variantId} direction="row" alignItems="center" spacing={1}>
                <Checkbox
                  size="small"
                  checked={Boolean(selected[item.variantId])}
                  onChange={(e) => toggle(item.variantId, e.target.checked)}
                />
                <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                  {item.title} · {item.colorName || 'بدون رنگ'} ·{' '}
                  {item.sku || item.barcode || 'بدون کد'}
                </Typography>
                {selected[item.variantId] ? (
                  <TextField
                    size="small"
                    type="number"
                    label="تعداد"
                    value={selected[item.variantId]}
                    onChange={(e) =>
                      setSelected((current) => ({
                        ...current,
                        [item.variantId]: Math.max(1, Math.min(1000, Number(e.target.value) || 1)),
                      }))
                    }
                    sx={{ width: 100 }}
                  />
                ) : null}
              </Stack>
            ))}
            {!allItems.length && (
              <Alert severity="info">برای ساخت لینک، ابتدا کالا یا واریانت را جست‌وجو کنید.</Alert>
            )}
          </Stack>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
            <TextField
              fullWidth
              size="small"
              label="نام کمپین"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثلاً تخفیف شب یلدا"
            />
            <TextField
              fullWidth
              size="small"
              label="انقضا"
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              fullWidth
              size="small"
              label="کد تخفیف"
              value={coupon}
              onChange={(e) => setCoupon(e.target.value)}
            />
            <TextField
              fullWidth
              select
              size="small"
              label="درگاه"
              value={gateway}
              onChange={(e) => setGateway(e.target.value)}
            >
              {GATEWAYS.map(([value, title]) => (
                <MenuItem key={value} value={value}>
                  {title}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              fullWidth
              size="small"
              label="منبع تبلیغ"
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
            <TextField
              fullWidth
              size="small"
              label="کانال"
              value={medium}
              onChange={(e) => setMedium(e.target.value)}
            />
          </Stack>
          <TextField
            fullWidth
            size="small"
            label="لینک آماده"
            value={url}
            InputProps={{ readOnly: true }}
            inputProps={{ dir: 'ltr' }}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button
              disabled={!url}
              variant="contained"
              startIcon={<ContentCopyRounded />}
              onClick={() =>
                copyTextToClipboard(url)
                  .then(() => toast.success('لینک کپی شد.'))
                  .catch(() => toast.error('کپی ممکن نشد.'))
              }
            >
              کپی لینک
            </Button>
            <Button
              disabled={loading}
              variant="outlined"
              startIcon={<SaveRounded />}
              onClick={() => void save()}
            >
              ذخیره لینک
            </Button>
            <Button variant="text" startIcon={<RestartAltRounded />} onClick={reset}>
              پاک‌سازی
            </Button>
          </Stack>
        </Stack>
      </Paper>
      <Paper
        elevation={0}
        sx={{ p: { xs: 2, md: 3 }, border: 1, borderColor: 'divider', borderRadius: 1 }}
      >
        <Typography fontWeight={800}>لینک‌های ذخیره‌شده</Typography>
        <Typography variant="caption" color="text.secondary">
          لینک‌های فعال، غیرفعال و منقضی‌شده را کنترل کنید.
        </Typography>
        <Divider sx={{ my: 1.5 }} />
        {saved.length ? (
          <Stack spacing={1}>
            {saved.map((row) => {
              const expired = row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now();
              return (
                <Stack
                  key={row._id}
                  direction={{ xs: 'column', md: 'row' }}
                  spacing={1}
                  alignItems={{ md: 'center' }}
                  sx={{ p: 1.25, bgcolor: 'action.hover', borderRadius: 1 }}
                >
                  <Stack sx={{ flex: 1, minWidth: 0 }}>
                    <Typography fontWeight={700}>{row.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {row.variants.length} واریانت · {row.clicks.toLocaleString('fa-IR')} کلیک ·{' '}
                      {row.analytics?.visits?.toLocaleString('fa-IR') ?? '۰'} بازدید ·{' '}
                      {row.analytics?.orders?.toLocaleString('fa-IR') ?? '۰'} سفارش ·{' '}
                      {(row.analytics?.revenue ?? 0).toLocaleString('fa-IR')} تومان درآمد ·{' '}
                      {expired ? 'منقضی' : row.active ? 'فعال' : 'غیرفعال'}
                    </Typography>
                  </Stack>
                  <Button
                    size="small"
                    startIcon={<ContentCopyRounded />}
                    onClick={() =>
                      copyTextToClipboard(savedUrl(row)).then(() => toast.success('لینک کپی شد.'))
                    }
                  >
                    کپی
                  </Button>
                  <IconButton
                    size="small"
                    color={row.active ? 'success' : 'warning'}
                    title="تغییر وضعیت"
                    onClick={() => void toggleSaved(row._id)}
                  >
                    <PowerSettingsNewRounded />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    title="حذف"
                    onClick={() => void removeSaved(row._id)}
                  >
                    <DeleteOutlineRounded />
                  </IconButton>
                </Stack>
              );
            })}
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            هنوز لینکی ذخیره نشده است.
          </Typography>
        )}
      </Paper>
    </Stack>
  );
}
