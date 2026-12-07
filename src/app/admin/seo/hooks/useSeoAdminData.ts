'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useCallback, useEffect, useState } from 'react';

export type SeoGscDashboard = {
  configured: boolean;
  proxy?: {
    configured: boolean;
    supported: boolean;
    source?: string;
    protocol?: string;
    requiresExternalXray?: boolean;
    message?: string;
  };
  lastSyncedAt?: string;
  totals: { clicks: number; impressions: number; pages: number };
  indexing: { indexed: number; notIndexed: number; error: number; unknown: number };
  opportunities: Array<{
    slug: string;
    query: string;
    position: number;
    impressions: number;
    clicks: number;
  }>;
};
export type SeoDashboard = {
  totalEntities: number;
  averageScore: number;
  byType: Array<{ type: string; count: number; averageScore: number }>;
  distribution: { good: number; medium: number; poor: number };
  autoManaged: number;
  recentTasks: number;
  gsc?: SeoGscDashboard | null;
};
export type SeoTask = {
  _id: string;
  slug: string;
  entityType: string;
  entityTitle?: string;
  status: string;
  scoreBefore?: number;
  scoreAfter?: number;
  keywords?: string[];
  error?: string;
  createdAt: string;
};
export type SeoKeyword = {
  _id: string;
  term: string;
  kind: string;
  score: number;
  occasion?: string;
};
export type SeoSuggestion = {
  _id: string;
  slug: string;
  entityTitle?: string;
  entityType: string;
  note?: string;
  after?: { content?: string };
};
export type SeoLanding = {
  _id: string;
  slug: string;
  entityTitle?: string;
  note?: string;
  status: string;
};
export type SeoSearchMetricRow = {
  slug: string;
  url?: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  indexState: string;
  indexDetail?: string;
  topQueries: Array<{ query: string; clicks: number; impressions: number; position: number }>;
  syncedAt?: string;
};
export type SeoSearchMetrics = {
  topPages: SeoSearchMetricRow[];
  lowCtrPages: SeoSearchMetricRow[];
  indexingIssues: SeoSearchMetricRow[];
  stalePages: SeoSearchMetricRow[];
};
export type SeoRouteVitals = {
  route: string;
  metrics: Record<string, { value: number; samples: number; poorRatio: number }>;
  samples: number;
  poor: boolean;
};
export type SeoDuplicateMeta = {
  duplicateTitleGroups: number;
  duplicateDescriptionGroups: number;
  affectedPages: number;
  groups: Array<{
    field: 'title' | 'description';
    value: string;
    pages: Array<{ slug: string; type: string; title: string }>;
  }>;
};
export type SeoGuardrailReport = {
  thinContent: Array<{ slug: string; type: string; title: string; contentLength: number }>;
  wrongNoindex: Array<{
    slug: string;
    type: string;
    title: string;
    impressions: number;
    indexState: string;
  }>;
  cannibalization: Array<{
    query: string;
    totalImpressions: number;
    pages: Array<{ slug: string; clicks: number; impressions: number; position: number }>;
  }>;
};
export type SeoAutomationReport = Record<string, unknown>;

type ActionResult = { key: string; url: string; body?: unknown };

export function useSeoAdminData() {
  const [dashboard, setDashboard] = useState<SeoDashboard | null>(null);
  const [tasks, setTasks] = useState<SeoTask[]>([]);
  const [keywords, setKeywords] = useState<SeoKeyword[]>([]);
  const [suggestions, setSuggestions] = useState<SeoSuggestion[]>([]);
  const [landings, setLandings] = useState<SeoLanding[]>([]);
  const [metrics, setMetrics] = useState<SeoSearchMetrics | null>(null);
  const [vitals, setVitals] = useState<SeoRouteVitals[]>([]);
  const [duplicates, setDuplicates] = useState<SeoDuplicateMeta | null>(null);
  const [guardrails, setGuardrails] = useState<SeoGuardrailReport | null>(null);
  const [lastReport, setLastReport] = useState<SeoAutomationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const get = (url: string) =>
        axiosRequest(url, { credentials: 'include' }).then((r) => safeJson(r));
      const [d, t, k, s, l, m, v, dup, g] = await Promise.all([
        get('/api/admin/seo/dashboard'),
        get('/api/admin/seo/tasks?limit=50'),
        get('/api/admin/seo/keywords'),
        get('/api/admin/seo/suggestions'),
        get('/api/admin/seo/landing'),
        get('/api/admin/seo/search-metrics?limit=25'),
        get('/api/admin/seo/web-vitals?limit=25'),
        get('/api/admin/seo/duplicates?limit=30'),
        get('/api/admin/seo/guardrails?limit=20'),
      ]);
      if (d.error) throw new Error(d.error);
      setDashboard(d.data);
      setTasks(t.items ?? []);
      setKeywords(k.items ?? []);
      setSuggestions(s.items ?? []);
      setLandings(l.items ?? []);
      setMetrics(m.data ?? null);
      setVitals(Array.isArray(v.data) ? v.data : []);
      setDuplicates(dup.data ?? null);
      setGuardrails(g.data ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'خطا در دریافت اطلاعات سئو');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const action = useCallback(
    async ({ key, url, body }: ActionResult) => {
      setBusy(key);
      setError(null);
      try {
        const res = await axiosRequest(url, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: body ? JSON.stringify(body) : undefined,
        });
        const payload = await safeJson(res);
        if (!res.ok || payload.error) throw new Error(payload.error || 'عملیات ناموفق بود');
        setLastReport(payload.data ?? payload);
        await load();
      } catch (e) {
        setError(e instanceof Error ? e.message : 'عملیات ناموفق بود');
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  const runFullAutomation = useCallback(async () => {
    setBusy('full');
    setError(null);
    try {
      const res = await axiosRequest('/api/admin/seo/automation', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'full' }),
      });
      const payload = await safeJson(res);
      if (payload.error) throw new Error(payload.error);
      for (let i = 0; i < 120; i++) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        const status = (
          await axiosRequest('/api/admin/seo/automation', { credentials: 'include' }).then((r) =>
            safeJson(r),
          )
        ).data;
        if (status?.state === 'done') {
          setLastReport((status.result ?? status) as SeoAutomationReport);
          await load();
          return;
        }
        if (status?.state === 'error')
          throw new Error(status.error || 'اتوماسیون کامل با خطا متوقف شد');
      }
      setError('اتوماسیون کامل همچنان در حال اجراست؛ نتیجه با «بروزرسانی» نمایش داده می‌شود.');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'عملیات ناموفق بود');
    } finally {
      setBusy(null);
    }
  }, [load]);

  return {
    dashboard,
    tasks,
    keywords,
    suggestions,
    landings,
    metrics,
    vitals,
    duplicates,
    guardrails,
    lastReport,
    loading,
    busy,
    error,
    load,
    action,
    runFullAutomation,
  };
}
