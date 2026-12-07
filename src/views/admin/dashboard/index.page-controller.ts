'use client';
import {
  Alert,
  Avatar,
  Box,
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
import { DateTime } from 'luxon';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import { useMemo, useState } from 'react';
import { axiosRequest } from '@/utils/axios-request';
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

export function usePageController() {
  const [range, setRange] = useState<TrendRange>('week');
  const [riskSweepRunning, setRiskSweepRunning] = useState(false);
  const { data, error, isLoading, isValidating, mutate } = useRequestCache<DashboardResponse>(
    '/api/admin/dashboard',
    fetchDashboard,
    { refreshInterval: 60_000 },
  );
  const dashboard = data?.data;
  const now = useMemo(() => new Date(), []);

  const lastUpdatedLabel = useMemo(() => {
    if (!dashboard?.lastUpdated) {
      return null;
    }
    const date = DateTime.fromISO(dashboard.lastUpdated, { zone: TEHRAN_ZONE }).setLocale('fa-IR');
    if (!date.isValid) {
      return null;
    }
    return date.toFormat('HH:mm');
  }, [dashboard?.lastUpdated]);

  const trend = useMemo(() => {
    if (!dashboard) {
      return { labels: [] as string[], data: [] as number[] };
    }
    const series =
      range === 'week'
        ? dashboard.revenueSeries.week
        : range === 'month'
          ? dashboard.revenueSeries.month
          : dashboard.revenueSeries.quarter;
    return {
      labels: series.map((point) => formatSeriesLabel(range, point.date)),
      data: series.map((point) => point.total),
    };
  }, [dashboard, range]);

  const statCards = useMemo<StatCardItem[]>(() => {
    return [
      {
        id: 'sales',
        title: 'فروش امروز',
        metric: dashboard?.stats.salesToday.value ?? 0,
        suffix: ' تومان',
        change: dashboard?.stats.salesToday.change ?? 0,
        icon: TrendingUpIcon,
        accentKey: 'primary',
        trend: dashboard?.revenueSeries.week.map((point) => point.total),
      },
      {
        id: 'orders',
        title: 'سفارش‌های امروز',
        metric: dashboard?.stats.ordersToday.value ?? 0,
        suffix: ' سفارش',
        change: dashboard?.stats.ordersToday.change ?? 0,
        icon: ShoppingBagIcon,
        accentKey: 'secondary',
      },
      {
        id: 'pending',
        title: 'سفارش‌های در انتظار',
        metric: dashboard?.stats.pendingOrders.value ?? 0,
        suffix: ' سفارش',
        change: dashboard?.stats.pendingOrders.change ?? 0,
        icon: LocalShippingIcon,
        accentKey: 'info',
      },
      {
        id: 'customers',
        title: 'مشتریان فعال',
        metric: dashboard?.stats.activeCustomers.value ?? 0,
        suffix: ' نفر',
        change: dashboard?.stats.activeCustomers.change ?? 0,
        icon: PeopleAltIcon,
        accentKey: 'success',
      },
    ];
  }, [
    dashboard?.revenueSeries.week,
    dashboard?.stats.activeCustomers.change,
    dashboard?.stats.activeCustomers.value,
    dashboard?.stats.ordersToday.change,
    dashboard?.stats.ordersToday.value,
    dashboard?.stats.pendingOrders.change,
    dashboard?.stats.pendingOrders.value,
    dashboard?.stats.salesToday.change,
    dashboard?.stats.salesToday.value,
  ]);

  const fulfillmentStats = useMemo(() => {
    if (!dashboard) {
      return [];
    }
    const total = dashboard.statusBreakdown.reduce((sum, stat) => sum + stat.count, 0);
    const breakdownMap = new Map(dashboard.statusBreakdown.map((item) => [item.status, item]));

    const items: Array<{
      id: string;
      title: string;
      accentKey: AccentKey;
      count: number;
      value: number;
    }> = [
      {
        id: 'paid',
        title: 'سفارش‌های تکمیل شده',
        accentKey: 'success',
        count: breakdownMap.get('paid')?.count ?? 0,
        value: breakdownMap.get('paid')?.value ?? 0,
      },
      {
        id: 'pending',
        title: 'در انتظار پردازش',
        accentKey: 'warning',
        count: breakdownMap.get('pending')?.count ?? 0,
        value: breakdownMap.get('pending')?.value ?? 0,
      },
      {
        id: 'canceled',
        title: 'لغو شده',
        accentKey: 'error',
        count: breakdownMap.get('canceled')?.count ?? 0,
        value: breakdownMap.get('canceled')?.value ?? 0,
      },
      {
        id: 'refunded',
        title: 'مرجوعی‌ها',
        accentKey: 'info',
        count: breakdownMap.get('refunded')?.count ?? 0,
        value: breakdownMap.get('refunded')?.value ?? 0,
      },
    ];

    return items.map((item) => {
      const progress = total === 0 ? 0 : (item.count / total) * 100;
      return {
        ...item,
        progress: progress > 100 ? 100 : progress,
        caption: `${item.count} سفارش`,
        detail: `${currencyFormatter.format(Math.round(item.value))} تومان`,
      };
    });
  }, [dashboard]);

  const topProducts = useMemo(() => {
    const palette: AccentKey[] = ['primary', 'secondary', 'info', 'success', 'warning'];

    if (!dashboard) {
      return [];
    }
    return dashboard.topProducts.map((product, index) => ({
      ...product,
      colorKey: palette[index % palette.length],
    }));
  }, [dashboard]);

  const conversionRate = clampRate(dashboard?.conversion.rate ?? 0);
  const isFetching = isLoading || isValidating;

  /**
   * Run the risk sweep straight from the dashboard alert. Without this the
   * operator had to open the risk page just to re-check whether a problem they
   * already fixed is still open.
   */
  async function runRiskSweep() {
    setRiskSweepRunning(true);
    try {
      const response = await axiosRequest('/api/admin/inventory-risk', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) throw new Error('اجرای بررسی ریسک ناموفق بود.');
      toast.success('بررسی ریسک موجودی اجرا شد.');
      await mutate();
    } catch (sweepError) {
      toast.error(
        sweepError instanceof Error ? sweepError.message : 'اجرای بررسی ریسک ناموفق بود.',
      );
    } finally {
      setRiskSweepRunning(false);
    }
  }

  return {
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
  };
}
