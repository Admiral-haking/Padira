'use client';
import { Chip, Stack } from '@mui/material';
import { useEffect, useState } from 'react';
import { axiosRequest } from '@/utils/axios-request';

export default function ProductPanelPresence({
  productId,
  sourceVendorId,
}: {
  productId: number;
  sourceVendorId: string;
}) {
  const [vendors, setVendors] = useState<
    Array<{
      vendor: string;
      exists: boolean;
      variantCount: number;
      cached?: boolean;
      source?: 'database';
      error?: string;
    }>
  >([]);
  const [loadError, setLoadError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const load = (fresh = false) => {
      const base = `/api/digikala/products/${productId}/vendors?sourceVendorId=${encodeURIComponent(sourceVendorId)}`;
      axiosRequest(fresh ? `${base}&fresh=${Date.now()}` : base, { credentials: 'include' })
        .then((response) => response.json())
        .then((data) => {
          if (!cancelled) {
            setLoadError(false);
            setVendors(Array.isArray(data?.vendors) ? data.vendors : []);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLoadError(true);
            setVendors([]);
          }
        });
    };
    const refresh = () => load(true);
    window.addEventListener('digikala-panel-presence-refresh', refresh);
    load();
    return () => {
      cancelled = true;
      window.removeEventListener('digikala-panel-presence-refresh', refresh);
    };
  }, [productId, sourceVendorId]);
  if (loadError) {
    return (
      <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.4 }}>
        <Chip
          size="small"
          color="warning"
          variant="outlined"
          label="وضعیت پنل‌های دیگر: خواندن ناموفق"
        />
      </Stack>
    );
  }
  if (!vendors.length) return null;
  return (
    <Stack direction="row" gap={0.5} flexWrap="wrap" sx={{ mt: 0.4 }}>
      {vendors.map((item) => (
        <Chip
          key={item.vendor}
          size="small"
          color={item.error ? 'warning' : item.exists ? 'success' : 'default'}
          variant="outlined"
          title={item.error || undefined}
          label={
            item.cached && item.exists
              ? `${item.vendor}: متصل (از دیتابیس) (${item.variantCount.toLocaleString('fa-IR')} واریانت)`
              : item.error
                ? `${item.vendor}: خواندن ناموفق`
                : item.exists
                  ? `${item.vendor}: متصل (${item.variantCount.toLocaleString('fa-IR')} واریانت)`
                  : `${item.vendor}: در دیتابیس یافت نشد`
          }
        />
      ))}
    </Stack>
  );
}
