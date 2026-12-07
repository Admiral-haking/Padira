'use client';
import {
  TableContainer,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Grid,
  IconButton,
  LinearProgress,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  TrendingUp as TrendingUpIcon,
  ShoppingBag as ShoppingBagIcon,
  LocalShipping as LocalShippingIcon,
  PeopleAlt as PeopleAltIcon,
  MoreHoriz as MoreHorizIcon,
  RefreshOutlined as RefreshOutlinedIcon,
} from '@mui/icons-material';
import Link from 'next/link';
import { DateTime } from 'luxon';
import useRequestCache from '@/hooks/use-request-cache';
import { useMemo, useState } from 'react';
import StatTile from './components/StatTile';
import TrendChart from './components/TrendChart';
import OperationalMetricsPanel from './components/OperationalMetricsPanel';
import StatusRail from './components/StatusRail';
import OrderStatusPanel from './components/OrderStatusPanel';
import TopProductsPanel from './components/TopProductsPanel';
import QuickActionsPanel from './components/QuickActionsPanel';
import { DashboardOperationalAlerts } from './components/DashboardOperationalAlerts';
import { adminCardSx } from '@/components/admin/admin-tokens';
import {
  currencyFormatter,
  percentFormatter,
  dateFormatter,
  fetchDashboard,
  statusIntentions,
  formatSeriesLabel,
  formatOrderTimestamp,
  clampRate,
  TEHRAN_ZONE,
  type TrendRange,
  type DashboardResponse,
  type StatCardItem,
  type AccentKey,
} from './dashboard-helpers';

import type { usePageController } from './index.page-controller';

type Model = ReturnType<typeof usePageController>;

export function renderPage(model: Model) {
  const {
    range,
    setRange,
    riskSweepRunning,
    runRiskSweep,
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    dashboard,
    now,
    lastUpdatedLabel,
    trend,
    statCards,
    fulfillmentStats,
    topProducts,
    conversionRate,
    isFetching,
  } = model;
  return (
    <Box sx={{ minHeight: '100%', bgcolor: 'background.default' }}>
      <Container maxWidth="xl" sx={{ overflowX: 'hidden' }}>
        <Box sx={{ px: { xs: 1.25, md: 3 }, py: { xs: 2, md: 3 }, pb: 7, mx: 'auto' }}>
          {isFetching ? (
            <LinearProgress
              sx={{
                mb: 2.5,
                height: 6,
                borderRadius: 999,
                bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.08)',
              }}
            />
          ) : null}

          {error ? (
            <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
              خطا در بارگیری داده‌های داشبورد. لطفا دقایقی دیگر دوباره تلاش کنید.
            </Alert>
          ) : null}

          <StatusRail
            siteName={data?.data?.siteName ?? ''}
            lastUpdatedLabel={lastUpdatedLabel}
            now={now}
            conversionRate={conversionRate}
            ordersToday={dashboard?.stats.ordersToday.value ?? 0}
            paid={dashboard?.conversion.paid ?? 0}
            total={dashboard?.conversion.total ?? 0}
          />

          <QuickActionsPanel />

          <OperationalMetricsPanel />

          <DashboardOperationalAlerts
            dashboard={dashboard}
            riskSweepRunning={riskSweepRunning}
            onRunRiskSweep={() => void runRiskSweep()}
          />

          {/* Console instrument bank: the lead metric is given double width so
              the row has a clear primary reading, and the rest sit beside it as
              secondary gauges. پادیرا tiles the same data as an even bento
              mosaic — the layouts are meant to diverge, not match. */}
          <Grid container spacing={3}>
            {statCards.map((item, index) => (
              <Grid key={item.id} size={index === 0 ? 12 : { xs: 12, sm: 6, lg: 4 }}>
                <StatTile item={item} lead={index === 0} />
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Tabs
                value={range}
                onChange={(_, value) => setRange(value)}
                sx={{
                  mb: 2,
                  '.MuiTabs-flexContainer': {
                    justifyContent: { xs: 'space-between', sm: 'flex-start' },
                  },
                  '.MuiTab-root': {
                    minHeight: 0,
                    py: 1.2,
                    px: 2.5,
                    borderRadius: 999,
                    mr: 1,
                    bgcolor: 'background.paper',
                    textTransform: 'none',
                    fontWeight: 600,
                    border: '1px solid rgba(var(--mui-palette-dividerChannel) / 0.6)',
                  },
                  '.Mui-selected': {
                    bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.12) !important',
                    color: 'var(--mui-palette-primary-main) !important',
                    borderColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.4)',
                  },
                  '.MuiTabs-indicator': {
                    display: 'none',
                  },
                }}
              >
                <Tab disableRipple value="week" label="نمای کلی هفتگی" />
                <Tab disableRipple value="month" label="روند هفتگی اخیر" />
                <Tab disableRipple value="quarter" label="سه‌ماهه جاری" />
              </Tabs>
              <TrendChart data={trend.data} labels={trend.labels} />
            </Grid>
            <Grid size={{ xs: 12, lg: 5 }}>
              <OrderStatusPanel
                stats={fulfillmentStats}
                conversionRate={conversionRate}
                paidCount={dashboard?.conversion.paid ?? 0}
                salesToday={dashboard?.stats.salesToday.value ?? 0}
                isFetching={isFetching}
                onRefresh={mutate}
              />
            </Grid>
          </Grid>

          <Grid container spacing={3} sx={{ mt: 1 }}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <Paper
                elevation={0}
                sx={{
                  ...adminCardSx,
                  p: { xs: 2, md: 3 },
                  overflow: 'hidden',
                }}
              >
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Stack spacing={0.5}>
                    <Typography variant="h6" fontWeight={700}>
                      آخرین سفارش‌ها
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      جزئیات سفارش‌های اخیر برای پیگیری سریع وضعیت
                    </Typography>
                  </Stack>
                  <Chip
                    label={`سفارش‌های امروز ${dashboard?.stats.ordersToday.value ?? 0}`}
                    size="small"
                    sx={{
                      bgcolor: 'rgba(var(--mui-palette-info-mainChannel) / 0.1)',
                      color: 'var(--mui-palette-info-main)',
                      borderRadius: 999,
                    }}
                  />
                </Stack>

                <TableContainer>
                  <Table
                    sx={{
                      mt: 2,
                      '& th': {
                        color: 'text.secondary',
                        fontWeight: 800,
                        borderBottomColor: 'rgba(var(--mui-palette-dividerChannel) / 0.5)',
                      },
                      '& td': {
                        borderBottomColor: 'rgba(var(--mui-palette-dividerChannel) / 0.38)',
                      },
                      '& tbody tr:hover': {
                        bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.035)',
                      },
                    }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell>کد سفارش</TableCell>
                        <TableCell>مشتری</TableCell>
                        <TableCell align="center">تعداد</TableCell>
                        <TableCell align="center">شهر</TableCell>
                        <TableCell align="right">مبلغ</TableCell>
                        <TableCell align="right">وضعیت</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {dashboard?.recentOrders.length ? (
                        dashboard.recentOrders.map((order) => {
                          const intention =
                            statusIntentions[order.status] ?? statusIntentions.pending;
                          return (
                            <TableRow key={order.id}>
                              <TableCell>
                                <Stack spacing={0.5}>
                                  <Typography fontWeight={600}>{order.number}</Typography>
                                  <Typography variant="caption" color="text.secondary">
                                    {formatOrderTimestamp(order.createdAt)}
                                  </Typography>
                                </Stack>
                              </TableCell>
                              <TableCell>
                                <Typography fontWeight={500}>{order.customer}</Typography>
                              </TableCell>
                              <TableCell align="center">{order.items || '-'}</TableCell>
                              <TableCell align="center">{order.city ?? '—'}</TableCell>
                              <TableCell align="right">
                                {currencyFormatter.format(Math.round(order.total))} تومان
                              </TableCell>
                              <TableCell align="right">
                                <Chip
                                  label={intention.label}
                                  size="small"
                                  color={intention.color}
                                  variant="outlined"
                                />
                              </TableCell>
                            </TableRow>
                          );
                        })
                      ) : (
                        <TableRow>
                          <TableCell colSpan={6} align="center">
                            <Typography variant="body2" color="text.secondary">
                              {isFetching ? (
                                <Skeleton width={200} />
                              ) : (
                                'سفارشی برای نمایش وجود ندارد.'
                              )}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Grid>
            <Grid size={{ xs: 12, lg: 5 }}>
              <TopProductsPanel products={topProducts} isFetching={isFetching} />
            </Grid>
          </Grid>
        </Box>
      </Container>
    </Box>
  );
}
