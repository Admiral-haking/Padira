'use client';

import {
  Box,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import {
  SeoDuplicateMeta,
  SeoGuardrailReport,
  SeoRouteVitals,
  SeoSearchMetricRow,
  SeoSearchMetrics,
} from '../hooks/useSeoAdminData';

const fmt = new Intl.NumberFormat('fa-IR');
const indexStateLabels: Record<
  string,
  { label: string; color: 'success' | 'warning' | 'error' | 'default' }
> = {
  indexed: { label: 'ایندکس‌شده', color: 'success' },
  crawled_not_indexed: { label: 'Crawled / ایندکس نشده', color: 'warning' },
  discovered_not_indexed: { label: 'Discovered / ایندکس نشده', color: 'warning' },
  excluded: { label: 'Excluded', color: 'default' },
  error: { label: 'خطا', color: 'error' },
  unknown: { label: 'نامشخص', color: 'default' },
};
function pct(value: number) {
  return `${fmt.format(Math.round(value * 1000) / 10)}٪`;
}
function dateLabel(value?: string) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' }).format(
      new Date(value),
    );
  } catch {
    return value;
  }
}

function MetricTable({
  title,
  items,
  empty,
}: {
  title: string;
  items: SeoSearchMetricRow[];
  empty: string;
}) {
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Typography fontWeight={900} sx={{ p: 2, pb: 1 }}>
        {title} ({fmt.format(items.length)})
      </Typography>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>صفحه</TableCell>
              <TableCell>کلیک/نمایش</TableCell>
              <TableCell>CTR</TableCell>
              <TableCell>رتبه</TableCell>
              <TableCell>ایندکس</TableCell>
              <TableCell>آخرین sync</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((row) => {
              const state = indexStateLabels[row.indexState] ?? indexStateLabels.unknown;
              return (
                <TableRow key={`${title}-${row.slug}`} hover>
                  <TableCell sx={{ minWidth: 260 }}>
                    <Typography variant="body2" fontWeight={700} dir="ltr">
                      {row.slug}
                    </Typography>
                    {row.topQueries.length > 0 && (
                      <Typography variant="caption" color="text.secondary">
                        {row.topQueries
                          .slice(0, 3)
                          .map((q) => q.query)
                          .join('، ')}
                      </Typography>
                    )}
                    {row.indexDetail && (
                      <Typography variant="caption" color="text.secondary" display="block">
                        {row.indexDetail}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell dir="ltr">
                    {fmt.format(row.clicks)} / {fmt.format(row.impressions)}
                  </TableCell>
                  <TableCell>{pct(row.ctr)}</TableCell>
                  <TableCell>
                    {row.position ? fmt.format(Math.round(row.position * 10) / 10) : '—'}
                  </TableCell>
                  <TableCell>
                    <Chip size="small" color={state.color} label={state.label} />
                  </TableCell>
                  <TableCell>{dateLabel(row.syncedAt)}</TableCell>
                </TableRow>
              );
            })}
            {!items.length && (
              <TableRow>
                <TableCell colSpan={6}>
                  <Typography color="text.secondary" variant="body2" sx={{ py: 2 }}>
                    {empty}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

export function SearchConsolePanel({ metrics }: { metrics: SeoSearchMetrics | null }) {
  if (!metrics)
    return (
      <Paper sx={{ p: 2 }}>
        <Typography fontWeight={900}>گزارش جزئی سرچ کنسول</Typography>
        <Typography color="text.secondary" variant="body2" mt={0.5}>
          هنوز داده‌ای بارگذاری نشده است.
        </Typography>
      </Paper>
    );
  return (
    <Stack spacing={2}>
      <MetricTable
        title="صفحات پربازده گوگل"
        items={metrics.topPages}
        empty="هنوز داده Search Console ذخیره نشده است."
      />
      <MetricTable
        title="صفحات با نمایش بالا و CTR پایین"
        items={metrics.lowCtrPages}
        empty="فعلاً صفحه‌ای با CTR پایین و نمایش قابل توجه دیده نمی‌شود."
      />
      <MetricTable
        title="مشکلات ایندکس و Coverage"
        items={metrics.indexingIssues}
        empty="فعلاً مشکل ایندکس ثبت‌شده‌ای وجود ندارد."
      />
      {metrics.stalePages.length > 0 && (
        <MetricTable
          title="داده‌های قدیمی و نیازمند sync"
          items={metrics.stalePages}
          empty="داده قدیمی وجود ندارد."
        />
      )}
    </Stack>
  );
}

export function WebVitalsPanel({ rows }: { rows: SeoRouteVitals[] }) {
  if (!rows.length) return null;
  const fmtMetric = (m?: { value: number }, unit = 'ms') =>
    !m ? '—' : unit === 'ms' ? `${fmt.format(Math.round(m.value))}ms` : fmt.format(m.value);
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Typography fontWeight={900} sx={{ p: 2, pb: 1 }}>
        سرعت صفحات (Core Web Vitals واقعی کاربران)
      </Typography>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>صفحه</TableCell>
              <TableCell>LCP</TableCell>
              <TableCell>INP</TableCell>
              <TableCell>CLS</TableCell>
              <TableCell>نمونه</TableCell>
              <TableCell>وضعیت</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.route} hover>
                <TableCell sx={{ minWidth: 240 }}>
                  <Typography variant="body2" fontWeight={700} dir="ltr">
                    {r.route}
                  </Typography>
                </TableCell>
                <TableCell dir="ltr">{fmtMetric(r.metrics.LCP)}</TableCell>
                <TableCell dir="ltr">{fmtMetric(r.metrics.INP)}</TableCell>
                <TableCell dir="ltr">{fmtMetric(r.metrics.CLS, '')}</TableCell>
                <TableCell>{fmt.format(r.samples)}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={r.poor ? 'error' : 'success'}
                    label={r.poor ? 'کند' : 'خوب'}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  );
}

export function DuplicatesPanel({ data }: { data: SeoDuplicateMeta | null }) {
  if (!data || data.groups.length === 0) return null;
  return (
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={0.5}>
        محتوای تکراری ({fmt.format(data.affectedPages)} صفحه)
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {fmt.format(data.duplicateTitleGroups)} عنوان و{' '}
        {fmt.format(data.duplicateDescriptionGroups)} توضیحات تکراری بین صفحات — گوگل صفحات با متای
        یکسان را رقیب هم می‌بیند.
      </Typography>
      <Stack spacing={1.5} mt={1.5}>
        {data.groups.map((g, i) => (
          <Paper key={`${g.field}-${i}`} variant="outlined" sx={{ p: 1.5 }}>
            <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
              <Chip
                size="small"
                color={g.field === 'title' ? 'warning' : 'default'}
                label={g.field === 'title' ? 'عنوان' : 'توضیحات'}
              />
              <Typography variant="body2" fontWeight={700} sx={{ flex: 1, minWidth: 0 }}>
                {g.value}
              </Typography>
              <Chip size="small" label={`${fmt.format(g.pages.length)} صفحه`} />
            </Stack>
            <Stack mt={0.5}>
              {g.pages.slice(0, 6).map((p) => (
                <Typography key={p.slug} variant="caption" color="text.secondary" dir="ltr">
                  {p.slug}
                </Typography>
              ))}
            </Stack>
          </Paper>
        ))}
      </Stack>
    </Paper>
  );
}

export function GuardrailsPanel({ data }: { data: SeoGuardrailReport | null }) {
  if (
    !data ||
    (data.thinContent.length === 0 &&
      data.wrongNoindex.length === 0 &&
      data.cannibalization.length === 0)
  )
    return null;
  return (
    <Paper sx={{ p: 2 }}>
      <Typography fontWeight={900} mb={1}>
        Guardrailهای سئو
      </Typography>
      <Stack spacing={1.5}>
        {data.thinContent.length > 0 && (
          <Paper variant="outlined" sx={{ p: 1.5 }}>
            <Typography variant="body2" fontWeight={700} mb={0.5}>
              محتوای نازک
            </Typography>
            {data.thinContent.slice(0, 5).map((row) => (
              <Typography key={row.slug} variant="caption" color="text.secondary" dir="ltr">
                {row.slug} · {fmt.format(row.contentLength)} chars
              </Typography>
            ))}
          </Paper>
        )}
        {data.wrongNoindex.length > 0 && (
          <Paper variant="outlined" sx={{ p: 1.5 }}>
            <Typography variant="body2" fontWeight={700} mb={0.5}>
              noindex مشکوک
            </Typography>
            {data.wrongNoindex.slice(0, 5).map((row) => (
              <Typography key={row.slug} variant="caption" color="text.secondary" dir="ltr">
                {row.slug} · {fmt.format(row.impressions)} impression · {row.indexState}
              </Typography>
            ))}
          </Paper>
        )}
        {data.cannibalization.length > 0 && (
          <Paper variant="outlined" sx={{ p: 1.5 }}>
            <Typography variant="body2" fontWeight={700} mb={0.5}>
              cannibalization کوئری
            </Typography>
            {data.cannibalization.slice(0, 5).map((row) => (
              <Typography key={row.query} variant="caption" color="text.secondary">
                {row.query} · {fmt.format(row.pages.length)} صفحه ·{' '}
                {fmt.format(row.totalImpressions)} impression
              </Typography>
            ))}
          </Paper>
        )}
      </Stack>
    </Paper>
  );
}
