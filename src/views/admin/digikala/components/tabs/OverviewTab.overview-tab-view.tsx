'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  LinearProgress,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import ShoppingCartRoundedIcon from '@mui/icons-material/ShoppingCartRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import MonetizationOnRoundedIcon from '@mui/icons-material/MonetizationOnRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ShoppingBagRoundedIcon from '@mui/icons-material/ShoppingBagRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import { RefreshButton } from '@/components/refresh';
import {
  toman,
  n,
  callProxy,
  RANGE_OPTIONS,
  type ChartItem,
  type TrendKpi,
} from '../insight-helpers';
import { KpiCard, MiniBarChart } from '../insight-components';

import type { useOverviewTabController } from './OverviewTab.overview-tab-controller';

type Model = ReturnType<typeof useOverviewTabController>;

export function renderOverviewTab(model: Model) {
  const {
    vendorId,
    kpi,
    setKpi,
    chart,
    setChart,
    deactivated,
    setDeactivated,
    overview,
    setOverview,
    overviewChart,
    setOverviewChart,
    exporting,
    requestOverviewExport,
    loading,
    setLoading,
    error,
    setError,
    range,
    setRange,
    abortRef,
    load,
    str,
    num,
  } = model;
  return (
    <Box>
      {loading && !kpi && <LinearProgress sx={{ mb: 2 }} />}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 2 }}
      >
        <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
          <Typography variant="subtitle2" color="text.secondary" sx={{ ml: 0.5 }}>
            بازه زمانی:
          </Typography>
          {RANGE_OPTIONS.map((opt) => (
            <Chip
              key={opt.value}
              label={opt.label}
              size="small"
              color={range === opt.value ? 'primary' : 'default'}
              variant={range === opt.value ? 'filled' : 'outlined'}
              onClick={() => setRange(opt.value)}
              clickable
            />
          ))}
        </Stack>
        <Stack direction="row" gap={1} alignItems="center">
          <Button
            size="small"
            variant="outlined"
            startIcon={exporting ? <CircularProgress size={14} /> : <DownloadRoundedIcon />}
            disabled={exporting}
            onClick={requestOverviewExport}
          >
            خروجی اکسل
          </Button>
          <RefreshButton disabled={loading} onClick={load} />
        </Stack>
      </Stack>

      {overview && (
        <>
          <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mb: 3 }}>
            <KpiCard
              title="فروش کل"
              value={`${toman(overview.grossSalesAmount)} ت`}
              icon={<MonetizationOnRoundedIcon />}
              color="success.main"
            />
            <KpiCard
              title="اقلام فروخته‌شده"
              value={n(overview.grossItemSold)}
              icon={<ShoppingBagRoundedIcon />}
              color="primary.main"
            />
            <KpiCard
              title="بازدید"
              value={n(overview.visitCount)}
              icon={<VisibilityRoundedIcon />}
              color="info.main"
            />
            <KpiCard
              title="نرخ تبدیل"
              value={`${n(Math.round(overview.conversionRate * 100) / 100)}٪`}
              icon={<ShoppingCartRoundedIcon />}
              color="warning.main"
            />
            <KpiCard
              title="تنوع فعال و قابل‌فروش"
              value={n(overview.countLiveVariants)}
              icon={<ShoppingBagRoundedIcon />}
              color="success.main"
            />
            <KpiCard
              title="تنوع بدون موجودی"
              value={n(overview.countDeactiveVariants)}
              icon={<WarningAmberRoundedIcon />}
              color="error.main"
            />
            <KpiCard
              title="تنوع دارای فروش"
              value={n(overview.countVariantsHavingSales)}
              icon={<ShoppingBagRoundedIcon />}
              color="info.main"
            />
            <KpiCard
              title="کل تنوع‌ها"
              value={n(overview.countVariants)}
              icon={<ShoppingBagRoundedIcon />}
              color="primary.main"
            />
          </Stack>

          {overviewChart.length > 0 && (
            <Card variant="outlined" sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                  فروش کل روزانه
                </Typography>
                <MiniBarChart items={overviewChart} valueKey="revenue" color="success.main" />
              </CardContent>
            </Card>
          )}

          <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 3 }}>
            {overview.netItemSoldIncredible > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`شگفت‌انگیز: ${n(overview.netItemSoldIncredible)}`}
              />
            )}
            {overview.netItemSoldMega > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`مگا کمپین: ${n(overview.netItemSoldMega)}`}
              />
            )}
            {overview.netItemSoldPeriodic > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`پروموشن زمان‌دار: ${n(overview.netItemSoldPeriodic)}`}
              />
            )}
            {overview.netItemSoldClickCampaigns > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`تبلیغات کلیکی: ${n(overview.netItemSoldClickCampaigns)}`}
              />
            )}
            {overview.approvedPromotionParticipation > 0 && (
              <Chip
                size="small"
                variant="outlined"
                label={`تأییدشده در پروموشن: ${n(overview.approvedPromotionParticipation)}`}
              />
            )}
          </Stack>
        </>
      )}

      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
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
      )}

      {/* KPI Cards */}
      <Stack direction="row" gap={1.5} flexWrap="wrap" sx={{ mb: 3 }}>
        <KpiCard
          title="فروش خالص"
          value={`${toman(kpi?.netSales ?? 0)} تومان`}
          pct={kpi?.netSalesPct}
          icon={<MonetizationOnRoundedIcon />}
          color="success.main"
          loading={loading && !kpi}
        />
        <KpiCard
          title="تعداد سفارشات"
          value={n(kpi?.orderCount ?? 0)}
          pct={kpi?.orderCountPct}
          icon={<ShoppingCartRoundedIcon />}
          color="primary.main"
          loading={loading && !kpi}
        />
        <KpiCard
          title="آیتم فروخته‌شده"
          value={n(kpi?.itemsSold ?? 0)}
          pct={kpi?.itemsSoldPct}
          icon={<ShoppingBagRoundedIcon />}
          color="secondary.main"
          loading={loading && !kpi}
        />
        <KpiCard
          title="بازدید"
          value={n(kpi?.visitCount ?? 0)}
          pct={kpi?.visitCountPct}
          icon={<VisibilityRoundedIcon />}
          color="info.main"
          loading={loading && !kpi}
        />
      </Stack>

      {/* Trend Chart */}
      {(chart.length > 0 || (loading && chart.length === 0)) && (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
              روند روزانه فروش
            </Typography>
            {loading && chart.length === 0 ? (
              <Skeleton height={80} sx={{ borderRadius: 1 }} />
            ) : (
              <>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mb: 0.5, display: 'block' }}
                >
                  فروش خالص (ریال)
                </Typography>
                <MiniBarChart
                  items={chart}
                  valueKey="revenue"
                  color="var(--mui-palette-success-main, #2e7d32)"
                />
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ mt: 1.5, mb: 0.5, display: 'block' }}
                >
                  تعداد سفارشات
                </Typography>
                <MiniBarChart
                  items={chart}
                  valueKey="orders"
                  color="var(--mui-palette-primary-main, #1976d2)"
                />
                <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
                  <Typography variant="caption" color="text.disabled">
                    {chart[0]?.label}
                  </Typography>
                  <Typography variant="caption" color="text.disabled">
                    {chart[chart.length - 1]?.label}
                  </Typography>
                </Stack>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Top Deactivated */}
      {deactivated.length > 0 && (
        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" gap={1} alignItems="center" sx={{ mb: 1.5 }}>
              <WarningAmberRoundedIcon color="warning" fontSize="small" />
              <Typography variant="subtitle2" fontWeight={700}>
                محصولات غیرفعال پرفروش
              </Typography>
            </Stack>
            <Stack spacing={1}>
              {deactivated.slice(0, 10).map((item, i) => (
                <Stack key={i} direction="row" alignItems="center" gap={1.5} sx={{ py: 0.5 }}>
                  {!!item.product_image && (
                    <Box
                      component="img"
                      src={str(item.product_image) ?? ''}
                      width={36}
                      height={36}
                      sx={{ borderRadius: 0.5, flexShrink: 0 }}
                    />
                  )}
                  <Stack flex={1} spacing={0.2}>
                    <Typography variant="body2" fontWeight={500}>
                      {str(item.product_title) ?? `#${i + 1}`}
                    </Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                      {str(item.category_title) && (
                        <Chip
                          size="small"
                          label={str(item.category_title) ?? ''}
                          variant="outlined"
                        />
                      )}
                      {!!item.gross_amount && (
                        <Typography variant="caption" color="error.main">
                          فروش قبلی: {toman(num(item.gross_amount))} تومان
                        </Typography>
                      )}
                    </Stack>
                  </Stack>
                </Stack>
              ))}
            </Stack>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
