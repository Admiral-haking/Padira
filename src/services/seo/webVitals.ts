import { connectMongoose } from '@/lib/mongoose';
import { ErrorLogModel } from '@/models/observability/ErrorLog';

/**
 * Core Web Vitals as an SEO signal.
 *
 * The site already collects real-user vitals (web-vitals-reporter → /api/client-vitals,
 * stored in error_logs with source "web-vitals"). This reads that RUM data back,
 * aggregates the field-measured LCP/INP/CLS per route, and surfaces the slow pages
 * — which Google demotes — so the engine can prioritise them. No new collection.
 */

// Google's "poor" field thresholds (ms for LCP/INP, unitless for CLS).
const THRESHOLDS: Record<string, number> = { LCP: 4000, INP: 500, CLS: 0.25 };
const CORE_METRICS = ['LCP', 'INP', 'CLS'];

export type RouteVitals = {
  route: string;
  /** Worst (p75-ish via average here) value per metric, keyed by metric name. */
  metrics: Record<string, { value: number; samples: number; poorRatio: number }>;
  /** Total samples across the core metrics for this route. */
  samples: number;
  /** True when any core metric is in Google's "poor" band on average. */
  poor: boolean;
};

function normaliseRoute(route?: string | null): string | null {
  if (!route) return null;
  try {
    // Stored route may be an absolute URL or a path; keep just the path, no query.
    const path = route.startsWith('http') ? new URL(route).pathname : route.split('?')[0];
    const clean = path.replace(/\/+$/, '') || '/';
    return clean;
  } catch {
    return null;
  }
}

/**
 * Aggregate field web-vitals per route over the last `days` (default 28). Returns
 * routes with enough samples, worst pages first. Best-effort: returns [] on error.
 */
export async function loadWebVitalsByRoute(
  options: { days?: number; minSamples?: number; limit?: number } = {},
): Promise<RouteVitals[]> {
  const days = options.days ?? 28;
  const minSamples = options.minSamples ?? 5;
  const limit = options.limit ?? 50;

  try {
    await connectMongoose();
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await ErrorLogModel.find({
      source: 'web-vitals',
      createdAt: { $gte: since },
    })
      .select({ route: 1, metadata: 1 })
      .limit(20_000)
      .lean();

    // route -> metric -> { sum, count, poor }
    const byRoute = new Map<string, Map<string, { sum: number; count: number; poor: number }>>();
    for (const row of rows as any[]) {
      const route = normaliseRoute(row.route);
      const name = String(row.metadata?.name ?? '');
      const value = Number(row.metadata?.value);
      if (!route || !CORE_METRICS.includes(name) || !Number.isFinite(value)) continue;
      const metricMap = byRoute.get(route) ?? new Map();
      const agg = metricMap.get(name) ?? { sum: 0, count: 0, poor: 0 };
      agg.sum += value;
      agg.count += 1;
      if (value > (THRESHOLDS[name] ?? Infinity)) agg.poor += 1;
      metricMap.set(name, agg);
      byRoute.set(route, metricMap);
    }

    const out: RouteVitals[] = [];
    for (const [route, metricMap] of byRoute) {
      const metrics: RouteVitals['metrics'] = {};
      let samples = 0;
      let poor = false;
      for (const [name, agg] of metricMap) {
        if (agg.count === 0) continue;
        const value = agg.sum / agg.count;
        const poorRatio = agg.poor / agg.count;
        metrics[name] = { value: Math.round(value * 1000) / 1000, samples: agg.count, poorRatio };
        samples += agg.count;
        if (value > (THRESHOLDS[name] ?? Infinity)) poor = true;
      }
      if (samples >= minSamples) out.push({ route, metrics, samples, poor });
    }

    // Worst first: poor pages, then by sample volume (most-visited slow pages matter most).
    out.sort((a, b) => Number(b.poor) - Number(a.poor) || b.samples - a.samples);
    return out.slice(0, limit);
  } catch {
    return [];
  }
}

/**
 * Per-route extra priority for the SEO engine, derived from poor field vitals.
 * A slow, high-traffic page gets the strongest boost. Empty map on no data.
 */
export async function loadWebVitalsSignals(): Promise<Map<string, number>> {
  const rows = await loadWebVitalsByRoute({ limit: 200 });
  const map = new Map<string, number>();
  for (const r of rows) {
    if (!r.poor) continue;
    // Up to +40, scaled by sample volume so a popular slow page outranks a rare one.
    map.set(r.route, Math.min(40, 15 + Math.log10(r.samples + 1) * 10));
  }
  return map;
}
