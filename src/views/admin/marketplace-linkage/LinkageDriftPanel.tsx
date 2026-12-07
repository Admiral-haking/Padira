'use client';

import { Alert, Box, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { CallSplitRounded, QrCode2Rounded } from '@mui/icons-material';

import useRequestCache from '@/hooks/use-request-cache';
import { axiosRequest } from '@/utils/axios-request';
import type { LinkageDriftReport, LinkageService } from '@/services/sync/linkage-drift';

const SERVICE_LABEL: Record<LinkageService, string> = {
  digikala: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
};

const fetcher = async (url: string): Promise<LinkageDriftReport> => {
  const response = await axiosRequest(url, { credentials: 'include' });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(json?.error || 'دریافت گزارش ناسازگاری اتصال‌ها ناموفق بود.');
  return json as LinkageDriftReport;
};

function SectionHeader({
  icon,
  title,
  count,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  description: string;
}) {
  return (
    <Stack spacing={0.5}>
      <Stack direction="row" spacing={1} alignItems="center">
        <Box sx={{ color: count > 0 ? 'error.main' : 'success.main', display: 'flex' }}>{icon}</Box>
        <Typography variant="subtitle1" fontWeight={900}>
          {title}
        </Typography>
        <Chip
          size="small"
          color={count > 0 ? 'error' : 'success'}
          label={count.toLocaleString('fa-IR')}
        />
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.9 }}>
        {description}
      </Typography>
    </Stack>
  );
}

/**
 * Linkage problems the stock pusher already reacts to but never reported: a
 * barcode claimed by two rows in one channel (the push refuses to guess and
 * silently stops syncing that variant), and a row whose linked site variant
 * carries a different barcode (pushes resolve by variantId, so the row's own
 * barcode misleads every barcode-based report).
 */
export default function LinkageDriftPanel() {
  const { data, error, isLoading } = useRequestCache<LinkageDriftReport>(
    '/api/admin/marketplace-linkage/drift',
    fetcher,
    { refreshInterval: 120_000 },
  );

  const duplicates = data?.duplicates ?? [];
  const drift = data?.barcodeDrift ?? [];
  const invalidMappings = data?.invalidMappings ?? [];

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 1, border: 1, borderColor: 'divider' }}
    >
      <Stack spacing={2}>
        <Typography variant="h6" fontWeight={950}>
          ناسازگاری اتصال‌ها
        </Typography>
        {isLoading ? <LinearProgress /> : null}
        {error ? (
          <Alert severity="error">
            {error instanceof Error ? error.message : 'دریافت گزارش ناموفق بود.'}
          </Alert>
        ) : null}

        <SectionHeader
          icon={<CallSplitRounded />}
          title="یک بارکد روی چند ردیف یک کانال"
          count={data?.stats.duplicateGroups ?? 0}
          description="تا وقتی دو ردیف یک بارکد را ادعا کنند، ارسال موجودی برای آن بارکد متوقف می‌ماند؛ سیستم بین آن‌ها حدس نمی‌زند."
        />
        {duplicates.length ? (
          <Stack spacing={1}>
            {duplicates.map((group) => (
              <Box
                key={`${group.service}:${group.vendorId}:${group.barcode}`}
                sx={{ p: 1.25, borderRadius: 1.5, border: 1, borderColor: 'error.light' }}
              >
                <Stack spacing={0.6}>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    flexWrap="wrap"
                    useFlexGap
                    alignItems="center"
                  >
                    <Chip size="small" label={SERVICE_LABEL[group.service]} />
                    <Typography variant="caption" color="text.secondary" dir="ltr">
                      {group.vendorId}
                    </Typography>
                    <Typography variant="body2" fontWeight={800} dir="ltr">
                      {group.barcode}
                    </Typography>
                    <Chip
                      size="small"
                      variant="outlined"
                      color="error"
                      label={`${group.rows.length.toLocaleString('fa-IR')} ردیف`}
                    />
                  </Stack>
                  {group.rows.map((row) => (
                    <Typography
                      key={row.id}
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      • {row.displayName || row.id}
                      {row.variantId ? ' — متصل به تنوع سایت' : ' — بدون اتصال به سایت'}
                      {typeof row.quantity === 'number'
                        ? ` — موجودی ${row.quantity.toLocaleString('fa-IR')}`
                        : ''}
                    </Typography>
                  ))}
                  <Typography variant="caption" color="error.main">
                    {group.suggestion}
                  </Typography>
                </Stack>
              </Box>
            ))}
          </Stack>
        ) : !isLoading ? (
          <Alert severity="success" variant="outlined" sx={{ py: 0.25 }}>
            بارکد تکراری در هیچ کانالی پیدا نشد.
          </Alert>
        ) : null}

        <SectionHeader
          icon={<QrCode2Rounded />}
          title="اختلاف بارکد ردیف با تنوع متصل"
          count={data?.stats.barcodeDrift ?? 0}
          description="ارسال موجودی بر اساس variantId انجام می‌شود، پس بارکد اشتباه روی ردیف باعث می‌شود گزارش‌های بارکدمحور (هلو، reconcile) عدد اشتباه بخوانند."
        />
        {drift.length ? (
          <Stack spacing={1}>
            {drift.map((row) => (
              <Box
                key={`${row.service}:${row.rowId}`}
                sx={{ p: 1.25, borderRadius: 1.5, border: 1, borderColor: 'warning.light' }}
              >
                <Stack spacing={0.5}>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    flexWrap="wrap"
                    useFlexGap
                    alignItems="center"
                  >
                    <Chip size="small" label={SERVICE_LABEL[row.service]} />
                    <Typography variant="caption" color="text.secondary" dir="ltr">
                      {row.vendorId}
                    </Typography>
                    <Typography variant="body2" fontWeight={800} sx={{ overflowWrap: 'anywhere' }}>
                      {row.displayName || row.siteProductTitle || row.rowId}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" dir="ltr" color="text.secondary">
                    row: {row.rowBarcode} ≠ site: {row.siteBarcode}
                  </Typography>
                  <Typography variant="caption" color="warning.main" sx={{ lineHeight: 1.9 }}>
                    {row.suggestion}
                  </Typography>
                </Stack>
              </Box>
            ))}
          </Stack>
        ) : !isLoading ? (
          <Alert severity="success" variant="outlined" sx={{ py: 0.25 }}>
            اختلاف بارکد بین ردیف‌های مارکت‌پلیس و تنوع‌های سایت دیده نشد.
          </Alert>
        ) : null}

        <SectionHeader
          icon={<QrCode2Rounded />}
          title="اتصال‌های ناقص یا بارکد نامعتبر"
          count={data?.stats.invalidMappings ?? 0}
          description="این ردیف‌ها تا زمان اصلاح نگاشت یا بارکد، نباید هدف ارسال موجودی قرار بگیرند."
        />
        {invalidMappings.length ? (
          <Stack spacing={1}>
            {invalidMappings.map((row) => (
              <Box
                key={`${row.service}:${row.rowId}`}
                sx={{ p: 1.25, borderRadius: 1.5, border: 1, borderColor: 'error.light' }}
              >
                <Stack spacing={0.5}>
                  <Stack
                    direction="row"
                    spacing={0.75}
                    flexWrap="wrap"
                    useFlexGap
                    alignItems="center"
                  >
                    <Chip size="small" label={SERVICE_LABEL[row.service]} />
                    <Typography variant="caption" color="text.secondary" dir="ltr">
                      {row.vendorId}
                    </Typography>
                    <Typography variant="body2" fontWeight={800}>
                      {row.displayName || row.rowId}
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="error.main">
                    {row.suggestion}
                  </Typography>
                </Stack>
              </Box>
            ))}
          </Stack>
        ) : !isLoading ? (
          <Alert severity="success" variant="outlined" sx={{ py: 0.25 }}>
            اتصال ناقص یا بارکد نامعتبر پیدا نشد.
          </Alert>
        ) : null}
      </Stack>
    </Paper>
  );
}
