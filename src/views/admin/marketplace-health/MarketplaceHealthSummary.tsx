'use client';

import { Alert, Button, Card, CardContent, Chip, Divider, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Get } from '@/services/http/client';

type Platform = 'basalaam' | 'snapp';
type HealthVendor = {
  status?: string;
  connectionState?: 'active' | 'registered_inactive' | 'registered_no_branches' | 'auth_failed';
  connectionMessage?: string;
  activeBranches?: number;
  metrics?: { variants?: number; missingBarcodes?: number; openOrders?: number };
  branches?: Array<{ id: string; title: string; status: string }>;
};

export function MarketplaceHealthSummary({ platform }: { platform: Platform }) {
  const [vendors, setVendors] = useState<HealthVendor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const endpoint = platform === 'basalaam' ? '/api/basalaam/health' : '/api/snapp/health';
  const label = platform === 'basalaam' ? 'باسلام' : 'اسنپ‌شاپ';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = (await Get(endpoint)) as { vendors?: HealthVendor[] };
      setVendors(Array.isArray(response.vendors) ? response.vendors : []);
    } catch {
      setError(`وضعیت اتصال ${label} خوانده نشد.`);
    } finally {
      setLoading(false);
    }
  }, [endpoint, label]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(
    () =>
      vendors.reduce(
        (summary, vendor) => ({
          connected: summary.connected + (vendor.status === 'connected' ? 1 : 0),
          registered: summary.registered + (vendor.status === 'registered_inactive' ? 1 : 0),
          variants: summary.variants + Number(vendor.metrics?.variants ?? 0),
          missing: summary.missing + Number(vendor.metrics?.missingBarcodes ?? 0),
          branches: summary.branches + Number(vendor.branches?.length ?? 0),
          errors: summary.errors + (vendor.status === 'error' ? 1 : 0),
        }),
        { connected: 0, registered: 0, variants: 0, missing: 0, branches: 0, errors: 0 },
      ),
    [vendors],
  );

  return (
    <Card variant="outlined" sx={{ mt: 2, borderRadius: 3 }}>
      <CardContent sx={{ p: { xs: 1.5, md: 2 } }}>
        <Stack spacing={1.5}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
            <Stack spacing={0.25}>
              <Typography variant="subtitle1" fontWeight={800}>
                سلامت اتصال {label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                وضعیت از API داخلی خوانده می‌شود؛ پاسخ موفق بدون read-back تأیید نهایی نیست.
              </Typography>
            </Stack>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Button
                size="small"
                variant="outlined"
                onClick={() => void load()}
                disabled={loading}
              >
                {loading ? 'در حال بررسی…' : 'بررسی مجدد'}
              </Button>
              <Button
                size="small"
                variant="contained"
                component={Link}
                href="/admin/marketplace-product-creation"
              >
                ساخت/اتصال محصول
              </Button>
            </Stack>
          </Stack>
          <Divider />
          {error ? <Alert severity="warning">{error}</Alert> : null}
          <Stack direction="row" flexWrap="wrap" gap={1} useFlexGap>
            <Chip
              label={`${totals.connected} اتصال عملیاتی از ${vendors.length}`}
              color={totals.errors || totals.registered ? 'warning' : 'success'}
            />
            {platform === 'snapp' && totals.registered ? (
              <Chip
                label={`${totals.registered} توکن ثبت‌شده بدون شعبه فعال`}
                color="warning"
                variant="outlined"
              />
            ) : null}
            <Chip
              label={`${totals.variants.toLocaleString('fa-IR')} واریانت متصل`}
              variant="outlined"
            />
            <Chip
              label={`${totals.missing.toLocaleString('fa-IR')} کد مفقود`}
              color={totals.missing ? 'warning' : 'default'}
              variant="outlined"
            />
            {platform === 'snapp' ? (
              <Chip label={`${totals.branches.toLocaleString('fa-IR')} شعبه`} variant="outlined" />
            ) : null}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
