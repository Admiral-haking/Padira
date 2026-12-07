'use client';

import { Alert, Chip, Stack, Typography } from '@mui/material';

function hasValue(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
  return true;
}

function variantFieldPresent(variants: Record<string, unknown>[], field: string): boolean {
  return (
    variants.length > 0 &&
    variants.every((variant) => {
      if (field === 'color')
        return hasValue(
          variant.color_id ?? variant.source_color_id ?? variant.color ?? variant.theme_values,
        );
      if (field === 'size')
        return hasValue(variant.size_id ?? variant.source_size_id ?? variant.size);
      if (field === 'supplier_code')
        return hasValue(variant.supplier_code ?? variant.seller_code ?? variant.site_supplier_code);
      if (field === 'size_guide')
        return hasValue(variant.size_guide ?? variant.sizeGuide ?? variant.sizes);
      return false;
    })
  );
}

export function TransferSourceSnapshotPanel({
  snapshot,
  loading = false,
  nonBlockingFields = ['brand', 'package_dimensions'],
}: {
  snapshot?: {
    fetchedAt?: string;
    variants?: unknown[];
    fieldPresence?: Record<string, string>;
    aiEnrichment?: Array<{ field?: string; variantKey?: string; confidence?: number }>;
  } | null;
  loading?: boolean;
  nonBlockingFields?: string[];
}) {
  if (loading) return <Alert severity="info">در حال خواندن کامل کالا و واریانت‌ها از مبدأ…</Alert>;
  if (!snapshot) return null;
  const variants = Array.isArray(snapshot.variants)
    ? snapshot.variants.filter(
        (variant): variant is Record<string, unknown> =>
          Boolean(variant) && typeof variant === 'object' && !Array.isArray(variant),
      )
    : [];
  const fields = Object.entries(snapshot.fieldPresence ?? {}).map(
    ([key, state]) =>
      [
        key,
        ['color', 'size', 'supplier_code', 'size_guide'].includes(key) &&
        variantFieldPresent(variants, key)
          ? 'present'
          : state,
      ] as [string, string],
  );
  const nonBlocking = new Set(nonBlockingFields);
  const missingFields = fields.filter(
    ([key, state]) => state !== 'present' && !nonBlocking.has(key),
  );
  const labels: Record<string, string> = {
    color: 'شناسه/نگاشت رنگ',
    size: 'شناسه/نگاشت سایز',
    size_guide: 'راهنمای سایز',
    package_dimensions: 'ابعاد بسته‌بندی',
    supplier_code: 'کد فروشنده',
    price: 'قیمت',
    stock: 'موجودی',
  };
  return (
    <Alert severity={missingFields.length ? 'warning' : 'success'}>
      <Typography variant="body2" fontWeight={700}>
        دادهٔ مبدأ ذخیره شد؛ {snapshot.variants?.length ?? 0} واریانت خوانده شد.
      </Typography>
      <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.75 }}>
        <Chip size="small" label={`${missingFields.length} فیلد نیازمند بررسی`} />
        <Chip size="small" variant="outlined" label="snapshot قابل‌پیگیری" />
        {(snapshot.aiEnrichment?.length ?? 0) > 0 && (
          <Chip
            size="small"
            color="info"
            variant="outlined"
            label={`${snapshot.aiEnrichment?.length} فیلد تکمیل‌شده با DeepSeek`}
          />
        )}
      </Stack>
      {missingFields.length ? (
        <Typography variant="caption" display="block" sx={{ mt: 0.75 }}>
          موارد ناقص:{' '}
          {missingFields.map(([key, state]) => `${labels[key] ?? key} (${state})`).join('، ')}.
          مقدار حدسی ارسال نمی‌شود؛ فیلدهای قابل تکمیل در جدول همین پنجره نمایش داده می‌شوند.
        </Typography>
      ) : null}
    </Alert>
  );
}
