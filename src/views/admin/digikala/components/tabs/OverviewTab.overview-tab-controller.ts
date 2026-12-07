'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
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
import { RefreshButton } from '@/components/refresh';
import { toast } from 'sonner';
import { dgkRequest } from '../dgk-proxy';
import {
  toman,
  n,
  callProxy,
  RANGE_OPTIONS,
  type ChartItem,
  type TrendKpi,
} from '../insight-helpers';
import { KpiCard, MiniBarChart } from '../insight-components';

/** GET /insight/overview `sum` — gross figures and variant counters. */
export interface OverviewSummary {
  grossSalesAmount: number;
  grossSalesAmountOld: number;
  grossItemSold: number;
  grossItemSoldOld: number;
  visitCount: number;
  visitCountOld: number;
  conversionRate: number;
  countVariants: number;
  countLiveVariants: number;
  countDeactiveVariants: number;
  countVariantsHavingSales: number;
  approvedPromotionParticipation: number;
  netItemSoldIncredible: number;
  netItemSoldMega: number;
  netItemSoldPeriodic: number;
  netItemSoldClickCampaigns: number;
}

export function useOverviewTabController({ vendorId }: { vendorId: string }) {
  const [kpi, setKpi] = useState<TrendKpi | null>(null);
  const [chart, setChart] = useState<ChartItem[]>([]);
  const [deactivated, setDeactivated] = useState<Record<string, unknown>[]>([]);
  const [overview, setOverview] = useState<OverviewSummary | null>(null);
  const [overviewChart, setOverviewChart] = useState<ChartItem[]>([]);
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState('last_30_days');
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    Promise.allSettled([
      callProxy(vendorId, `insight/trend-sales-reports?range=${range}`, ctrl.signal),
      callProxy(vendorId, 'insight/top-deactivated', ctrl.signal),
      callProxy(vendorId, `insight/overview?range=${range}`, ctrl.signal),
    ])
      .then(([tr, dea, ov]) => {
        if (tr.status === 'fulfilled') {
          // `items` is an ARRAY in the spec (one element per report), even
          // though it carries a single KPI object. Normalise both shapes.
          const d = tr.value?.data?.data ?? tr.value?.data ?? {};
          const rawItems = d?.items ?? {};
          const items = Array.isArray(rawItems) ? (rawItems[0] ?? {}) : (rawItems ?? {});

          const safeNum = (obj: unknown, key: string) => {
            if (typeof obj !== 'object' || obj === null) return 0;
            const val = (obj as Record<string, unknown>)[key];
            return typeof val === 'number' ? val : 0;
          };
          const safePct = (obj: unknown, key: string) => {
            if (typeof obj !== 'object' || obj === null) return 0;
            const val = (obj as Record<string, unknown>)[key];
            return typeof val === 'number' && isFinite(val) ? val : 0;
          };

          setKpi({
            netSales: safeNum(items.net_sales, 'amount'),
            netSalesPct: safePct(items.net_sales, 'percentage'),
            orderCount: safeNum(items.order_count, 'count'),
            orderCountPct: safePct(items.order_count, 'percentage'),
            itemsSold: safeNum(items.net_item_sold, 'count'),
            itemsSoldPct: safePct(items.net_item_sold, 'percentage'),
            visitCount: safeNum(items.visit_count, 'count'),
            visitCountPct: safePct(items.visit_count, 'percentage'),
          });

          const chartArr = Array.isArray(items.chart) ? items.chart : [];
          setChart(
            chartArr.map((it: Record<string, unknown>) => ({
              label: String(it.date ?? '').slice(0, 10),
              revenue: Number(it.net_sales_amount ?? 0),
              orders: Number(it.order_count ?? 0),
            })),
          );
        }
        if (dea.status === 'fulfilled') {
          const d = dea.value?.data?.data ?? dea.value?.data ?? {};
          setDeactivated((d?.items ?? (Array.isArray(d) ? d : [])) as Record<string, unknown>[]);
        }
        if (ov.status === 'fulfilled') {
          // GET /insight/overview returns per-day `charts` plus `sum`/`old_sum`.
          // `items` is documented as an array but has been seen as an object.
          const d = ov.value?.data?.data ?? ov.value?.data ?? {};
          const rawItems = d?.items ?? {};
          const entry = Array.isArray(rawItems) ? (rawItems[0] ?? {}) : (rawItems ?? {});
          const sum = (entry.sum ?? {}) as Record<string, unknown>;
          const oldSum = (entry.old_sum ?? {}) as Record<string, unknown>;
          const read = (obj: unknown, key: string) => {
            const value = (obj as Record<string, unknown> | undefined)?.[key];
            return typeof value === 'number' && Number.isFinite(value) ? value : 0;
          };
          setOverview({
            grossSalesAmount: read(sum, 'gross_sales_amount'),
            grossSalesAmountOld: read(oldSum, 'gross_sales_amount'),
            grossItemSold: read(sum, 'gross_item_sold'),
            grossItemSoldOld: read(oldSum, 'gross_item_sold'),
            visitCount: read(sum, 'visit_count'),
            visitCountOld: read(oldSum, 'visit_count'),
            conversionRate: read(sum, 'conversion_rate'),
            countVariants: read(sum, 'count_variants'),
            countLiveVariants: read(sum, 'count_live_variants'),
            countDeactiveVariants: read(sum, 'count_deactive_variants'),
            countVariantsHavingSales: read(sum, 'count_variants_having_sales'),
            approvedPromotionParticipation: read(sum, 'approved_promotion_participation'),
            netItemSoldIncredible: read(sum, 'net_item_sold_incredible_promotions'),
            netItemSoldMega: read(sum, 'net_item_sold_mega_promotions'),
            netItemSoldPeriodic: read(sum, 'net_item_sold_periodic_promotions'),
            netItemSoldClickCampaigns: read(sum, 'net_item_sold_click_campaigns'),
          });
          const charts = Array.isArray(entry.charts) ? entry.charts : [];
          setOverviewChart(
            charts.map((it: Record<string, unknown>) => ({
              label: String(it.date ?? '').slice(0, 10),
              revenue: Number(it.gross_sales_amount ?? 0),
              orders: Number(it.gross_item_sold ?? 0),
            })),
          );
        }
        const allFailed = [tr, dea, ov].every((r) => r.status === 'rejected');
        if (allFailed) {
          const err = (tr as PromiseRejectedResult).reason as Error;
          if (err.name !== 'AbortError') setError(err.message);
        }
      })
      .finally(() => setLoading(false));
  }

  /** POST /insight/overview/export — Digikala emails the Excel file. */
  async function requestOverviewExport() {
    setExporting(true);
    try {
      const json = await dgkRequest(vendorId, 'POST', 'insight/overview/export', { body: {} });
      toast.success(
        json?.data?.data?.message ?? 'درخواست خروجی ثبت شد؛ فایل به ایمیل فروشنده ارسال می‌شود.',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در درخواست خروجی');
    } finally {
      setExporting(false);
    }
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId, range]);

  const str = (v: unknown) => (v != null ? String(v) : null);
  const num = (v: unknown) => (v != null && isFinite(Number(v)) ? Number(v) : 0);

  return {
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
  };
}
