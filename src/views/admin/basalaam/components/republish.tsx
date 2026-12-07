'use client';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';

import { Section, fa } from './tools';
import { useBslRepublishController, type RepublishJob } from './republish.bsl-republish-controller';

const STATUS_LABEL: Record<RepublishJob['status'], string> = {
  queued: 'در صف',
  running: 'در حال اجرا',
  succeeded: 'انجام شد',
  failed: 'ناموفق',
};

const STATUS_COLOR: Record<RepublishJob['status'], 'default' | 'info' | 'success' | 'error'> = {
  queued: 'default',
  running: 'info',
  succeeded: 'success',
  failed: 'error',
};

/** Live progress of an active or finished bulk-republish job. */
function JobProgress({ job }: { job: RepublishJob }) {
  const r = job.result ?? {};
  const considered = r.considered ?? 0;
  const processed = r.processed ?? (job.status === 'succeeded' ? considered : 0);
  const pct = considered > 0 ? Math.min(100, Math.round((processed / considered) * 100)) : 0;
  const active = job.status === 'queued' || job.status === 'running';
  return (
    <Stack gap={1}>
      <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
        <Chip size="small" color={STATUS_COLOR[job.status]} label={STATUS_LABEL[job.status]} />
        {active ? <CircularProgress size={16} /> : null}
        {job.attempts > 0 ? (
          <Chip
            size="small"
            variant="outlined"
            label={`تلاش ${fa(job.attempts)} از ${fa(job.maxAttempts)}`}
          />
        ) : null}
      </Stack>
      {considered > 0 ? (
        <Box>
          <LinearProgress
            variant={job.status === 'queued' ? 'indeterminate' : 'determinate'}
            value={pct}
          />
          <Typography variant="caption" color="text.secondary">
            {fa(processed)} از {fa(considered)} ({fa(pct)}٪)
          </Typography>
        </Box>
      ) : null}
      <Stack direction="row" gap={1} flexWrap="wrap">
        <Chip size="small" color="success" label={`خروج از بایگانی: ${fa(r.republished ?? 0)}`} />
        <Chip size="small" color="info" label={`قیمت همگام: ${fa(r.pricesSynced ?? 0)}`} />
        <Chip size="small" variant="outlined" label={`موجودی همگام: ${fa(r.stockSynced ?? 0)}`} />
        {(r.errorCount ?? r.errors?.length ?? 0) > 0 ? (
          <Chip
            size="small"
            color="error"
            label={`خطا: ${fa(r.errorCount ?? r.errors?.length ?? 0)}`}
          />
        ) : null}
      </Stack>
      {job.lastError ? (
        <Typography variant="caption" color="error">
          {job.lastError}
        </Typography>
      ) : null}
      {job.result?.errors?.length ? (
        <Stack gap={0.5} sx={{ maxHeight: 160, overflow: 'auto' }}>
          {job.result.errors.slice(0, 50).map((er, i) => (
            <Typography key={`${er.bslProductId}-${i}`} variant="caption" color="error">
              #{er.bslProductId} {er.barcode ? `(${er.barcode})` : ''} — {er.reason}
            </Typography>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
}

export default function BslRepublish({ vendorId }: { vendorId: string }) {
  const m = useBslRepublishController({ vendorId });
  return (
    <Section
      title="خروج گروهی از بایگانی + همگام‌سازی قیمت"
      desc="همهٔ واریانت‌های متصلِ باسلام را از بایگانی خارج می‌کند و قیمت اصلی‌شان را با قیمت واریانت متصل در سایت یکی می‌کند. اجرا در صف پس‌زمینه انجام می‌شود و با بستن صفحه قطع نمی‌شود."
    >
      <Stack gap={1.5}>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            variant="outlined"
            color="success"
            disabled={m.previewBusy || m.isActive}
            onClick={m.runPreview}
          >
            {m.previewBusy ? <CircularProgress size={18} /> : 'پیش‌نمایش تغییرات'}
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={m.queueing || m.isActive}
            onClick={m.enqueue}
          >
            {m.queueing ? <CircularProgress size={18} /> : 'افزودن به صف و اجرا'}
          </Button>
          <Button variant="text" color="inherit" onClick={() => m.refreshJob()}>
            به‌روزرسانی وضعیت
          </Button>
        </Stack>

        {/* Active/last job from the queue (persists across refreshes). */}
        {m.job ? (
          <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
            <Typography variant="caption" color="text.secondary">
              آخرین عملیات صف
            </Typography>
            <Box sx={{ mt: 1 }}>
              <JobProgress job={m.job} />
            </Box>
          </Box>
        ) : null}

        {/* Preview (dry-run) — nothing has been sent to Basalam yet. */}
        {m.preview ? (
          <Stack gap={1}>
            <Alert severity="warning" variant="outlined">
              این فقط پیش‌نمایش است؛ برای اعمال واقعی «افزودن به صف و اجرا» را بزنید.
            </Alert>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip color="primary" label={`بررسی‌شده: ${fa(m.preview.considered)}`} />
              <Chip color="success" label={`خروج از بایگانی: ${fa(m.preview.republished)}`} />
              <Chip color="info" label={`تغییر قیمت: ${fa(m.preview.pricesSynced)}`} />
              {m.preview.errors.length ? (
                <Chip color="error" label={`بدون اتصال/خطا: ${fa(m.preview.errors.length)}`} />
              ) : null}
            </Stack>
            {m.preview.plan.length ? (
              <Stack gap={0.5} sx={{ maxHeight: 280, overflow: 'auto' }}>
                {m.preview.plan.slice(0, 200).map((p, i) => (
                  <Stack
                    key={`${p.bslProductId}-${p.bslVariantId}-${i}`}
                    direction="row"
                    gap={1}
                    alignItems="center"
                    sx={{ p: 0.75, border: 1, borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                      {p.displayName || p.barcode || `#${p.bslProductId}`}
                    </Typography>
                    <Chip
                      size="small"
                      color={p.currentPrice !== p.newPrice ? 'warning' : 'default'}
                      variant="outlined"
                      label={`${fa(p.currentPrice)} ← ${fa(p.newPrice)} ت`}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={`موجودی: ${fa(p.currentStock)} ← ${fa(p.newStock)}`}
                    />
                  </Stack>
                ))}
              </Stack>
            ) : (
              <Alert severity="info" variant="outlined">
                هیچ واریانت متصلی برای همگام‌سازی پیدا نشد.
              </Alert>
            )}
          </Stack>
        ) : null}

        {!m.job && !m.preview ? (
          <Alert severity="info" variant="outlined">
            فقط واریانت‌هایی که در سایت به یک واریانت متصل‌اند پردازش می‌شوند. ابتدا «پیش‌نمایش» را
            بزنید، سپس «افزودن به صف و اجرا».
          </Alert>
        ) : null}
      </Stack>
    </Section>
  );
}
