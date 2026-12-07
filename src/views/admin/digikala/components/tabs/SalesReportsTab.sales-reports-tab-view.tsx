'use client';
import { Box, Button, Chip, Divider, Skeleton, Stack, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { RefreshButton } from '@/components/refresh';
import { exportCsv, callProxy, RANGE_OPTIONS, type SalesReportItem } from '../insight-helpers';

import type { useSalesReportsTabController } from './SalesReportsTab.sales-reports-tab-controller';

type Model = ReturnType<typeof useSalesReportsTabController>;

export function renderSalesReportsTab(model: Model) {
  const {
    vendorId,
    items,
    setItems,
    loading,
    setLoading,
    error,
    setError,
    range,
    setRange,
    page,
    setPage,
    totalPages,
    setTotalPages,
    abortRef,
    load,
    tomanFn,
  } = model;
  if (loading && items.length === 0) {
    return (
      <Stack spacing={1}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} height={60} sx={{ borderRadius: 1 }} />
        ))}
      </Stack>
    );
  }

  if (error) {
    return (
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1}
        sx={{
          p: 2,
          border: 1,
          borderColor: 'error.light',
          borderRadius: 2,
          bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
        }}
      >
        <Typography variant="body2" color="error.main">
          {error}
        </Typography>
        <Button variant="outlined" color="error" size="small" onClick={load}>
          تلاش دوباره
        </Button>
      </Stack>
    );
  }

  return (
    <Box>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Stack direction="row" gap={0.75} alignItems="center">
          <Typography variant="caption" color="text.secondary">
            بازه:
          </Typography>
          {RANGE_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              size="small"
              color={range === opt.value ? 'primary' : 'default'}
              variant={range === opt.value ? 'filled' : 'outlined'}
              onClick={() => {
                setRange(opt.value);
                setPage(1);
              }}
              clickable
            />
          ))}
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
            {items.length} محصول
          </Typography>
        </Stack>
        <Stack direction="row" gap={1} alignItems="center">
          <Button
            size="small"
            variant="outlined"
            startIcon={<DownloadRoundedIcon fontSize="small" />}
            disabled={!items.length}
            onClick={() =>
              exportCsv('gozaresh-foroosh', items as Record<string, unknown>[], [
                { key: 'title', label: 'عنوان' },
                { key: 'category_title', label: 'دسته' },
                { key: 'net_sales_amount', label: 'فروش خالص (ریال)' },
                { key: 'gross_sales_amount', label: 'فروش ناخالص (ریال)' },
                { key: 'net_item_sold', label: 'تعداد فروش' },
                { key: 'order_count', label: 'سفارشات' },
                { key: 'visit_count', label: 'بازدید' },
                { key: 'conversion_rate', label: 'نرخ تبدیل' },
              ])
            }
          >
            خروجی CSV
          </Button>
          <RefreshButton disabled={loading} onClick={load} />
        </Stack>
      </Stack>

      {items.length === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>
          داده‌ای یافت نشد
        </Typography>
      ) : (
        <Stack
          spacing={0}
          divider={<Divider />}
          sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}
        >
          {items.map((it, i) => (
            <Stack
              key={it.product_id ?? i}
              direction="row"
              gap={1.5}
              alignItems="center"
              sx={{ px: 2, py: 1.25, '&:hover': { bgcolor: 'action.hover' } }}
            >
              {!!it.image && (
                <Box
                  component="img"
                  src={String(it.image)}
                  width={40}
                  height={40}
                  sx={{ borderRadius: 0.5, flexShrink: 0 }}
                />
              )}
              <Stack flex={1} spacing={0.2} minWidth={0}>
                <Typography variant="body2" fontWeight={600}>
                  {it.title ?? `محصول ${i + 1}`}
                </Typography>
                {it.category_title && (
                  <Typography variant="caption" color="text.secondary">
                    {it.category_title}
                  </Typography>
                )}
              </Stack>
              <Stack
                direction="row"
                gap={2}
                alignItems="center"
                flexShrink={0}
                flexWrap="wrap"
                justifyContent="flex-end"
              >
                <Stack alignItems="flex-end">
                  <Typography variant="caption" color="text.secondary">
                    فروش خالص
                  </Typography>
                  <Typography variant="body2" fontWeight={700} color="success.main">
                    {it.net_sales_amount != null
                      ? `${tomanFn(Number(it.net_sales_amount))} ت`
                      : '—'}
                  </Typography>
                </Stack>
                <Stack alignItems="flex-end">
                  <Typography variant="caption" color="text.secondary">
                    فروخته شده
                  </Typography>
                  <Typography variant="body2">{it.net_item_sold ?? '—'}</Typography>
                </Stack>
                <Stack alignItems="flex-end">
                  <Typography variant="caption" color="text.secondary">
                    سفارشات
                  </Typography>
                  <Typography variant="body2">{it.order_count ?? '—'}</Typography>
                </Stack>
                {it.conversion_rate != null && (
                  <Stack alignItems="flex-end">
                    <Typography variant="caption" color="text.secondary">
                      نرخ تبدیل
                    </Typography>
                    <Typography variant="body2">
                      {Number(it.conversion_rate).toFixed(2)}%
                    </Typography>
                  </Stack>
                )}
              </Stack>
            </Stack>
          ))}
        </Stack>
      )}

      {totalPages > 1 && (
        <Stack alignItems="center" sx={{ mt: 2 }}>
          <Chip
            label={`صفحه ${page} از ${totalPages}`}
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            clickable
            color="primary"
            variant="outlined"
            size="small"
          />
        </Stack>
      )}
    </Box>
  );
}
