'use client';

import { useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Container, Stack, Typography } from '@mui/material';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import FileDownloadRoundedIcon from '@mui/icons-material/FileDownloadRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import useRequestCache from '@/hooks/use-request-cache';
import type {
  RangePreset,
  ReportMode,
  SalesReportItem,
  SalesReportResponse,
} from './sales-report.types';
import { fetchSalesReport } from './sales-report.api';
import { filterSalesReportItems, toCsv } from './sales-report.utils';
import ReportFilters from './components/SalesReportFilters';
import ReportSummary from './components/ReportSummary';
import SalesReportTable from './components/SalesReportTable';

export default function SalesReportsAdminView() {
  const [range, setRange] = useState<RangePreset>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [mode, setMode] = useState<ReportMode>('all');
  const [platformFilter, setPlatformFilter] = useState('all');

  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    params.set('range', range);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return `/api/admin/sales-reports?${params.toString()}`;
  }, [from, range, to]);

  const { data, error, isLoading, mutate } = useRequestCache(endpoint, fetchSalesReport, {
    keepPreviousData: true,
  });

  const items = useMemo(() => {
    return filterSalesReportItems(data?.items ?? [], mode, platformFilter);
  }, [data?.items, mode, platformFilter]);

  const downloadCsv = () => {
    const blob = new Blob(['\uFEFF' + toCsv(items)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sales-report-${range}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const selectedPlatformLabel = useMemo(() => {
    if (platformFilter === 'all') return 'تجمیع همه پلتفرم‌ها';
    const row = data?.platformSummary.find(
      (item) => `${item.platform}:${item.vendorId}` === platformFilter,
    );
    return row ? `${row.platformLabel} - ${row.vendorLabel}` : 'پلتفرم انتخاب‌شده';
  }, [data?.platformSummary, platformFilter]);

  if (error) {
    return (
      <Container maxWidth="xl" sx={{ py: 3 }}>
        <Alert severity="error">
          {error instanceof Error ? error.message : 'خطا در دریافت گزارش'}
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
      <Stack spacing={2.5}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'stretch', md: 'flex-start' }}
          gap={2}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <AssessmentRoundedIcon color="primary" />
              <Typography variant="h5" fontWeight={950}>
                گزارش فروش کالاها
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              گزارش کامل فروش به تفکیک کالا، واریانت، تعداد، مبلغ، موجودی و کالاهای بدون فروش.
            </Typography>
            <Typography variant="caption" color="text.secondary">
              نمایش فعلی: {selectedPlatformLabel} | {items.length.toLocaleString('fa-IR')} ردیف
            </Typography>
          </Box>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button
              variant="outlined"
              startIcon={isLoading ? <CircularProgress size={16} /> : <RefreshRoundedIcon />}
              onClick={() => void mutate()}
              disabled={isLoading}
            >
              بروزرسانی
            </Button>
            <Button
              variant="contained"
              startIcon={<FileDownloadRoundedIcon />}
              onClick={downloadCsv}
              disabled={!items.length}
            >
              خروجی CSV
            </Button>
          </Stack>
        </Stack>

        <ReportFilters
          range={range}
          from={from}
          to={to}
          mode={mode}
          platformFilter={platformFilter}
          platformSummary={data?.platformSummary ?? []}
          onRangeChange={setRange}
          onFromChange={setFrom}
          onToChange={setTo}
          onModeChange={setMode}
          onPlatformChange={setPlatformFilter}
        />

        {isLoading && !data ? (
          <Stack alignItems="center" sx={{ py: 8 }}>
            <CircularProgress />
          </Stack>
        ) : null}

        {data ? (
          <>
            <ReportSummary data={data} />
            <SalesReportTable items={items} />
          </>
        ) : null}
      </Stack>
    </Container>
  );
}
