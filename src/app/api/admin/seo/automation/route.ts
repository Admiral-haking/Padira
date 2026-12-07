import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import {
  evaluateMetaOutcomes,
  autoApplySafeSeoSuggestions,
  generateBodySuggestions,
  generateFaqSuggestions,
  generateOccasionLandings,
  generateOpportunityLandings,
  runSeoBatch,
  runSeoSelfHealing,
  suggestNoindexForDeadPages,
} from '@/services/seo/seoEngine';
import { loadSeoRuntimeSettings } from '@/services/seo/seoSettings';
import { getActiveKeywords, refreshTrends } from '@/services/seo/trendEngine';
import {
  inspectStaleIndexStates,
  listSitemapStatus,
  submitSitemap,
  syncSearchConsole,
} from '@/services/seo/searchConsole';

export const runtime = 'nodejs';
export const maxDuration = 300;

type AutomationAction = 'sync_google' | 'inspect' | 'sitemap' | 'full';

function readAction(value: unknown): AutomationAction {
  if (value === 'sync_google' || value === 'inspect' || value === 'sitemap') return value;
  return 'full';
}

// In-process status for the long "full" run. Full automation does ~12 heavy steps
// (GSC sync + inspect + sitemap + LLM suggestions + landings + self-heal) that
// blow past nginx's 60s proxy timeout → the old synchronous handler returned 504
// and nothing got applied. So "full" now runs detached and the admin polls this.
type FullRunStatus = {
  state: 'idle' | 'running' | 'done' | 'error';
  startedAt?: string;
  finishedAt?: string;
  result?: Record<string, unknown>;
  error?: string;
};
const g = globalThis as typeof globalThis & { __seoFullRun?: FullRunStatus };
g.__seoFullRun ??= { state: 'idle' };

async function runFullAutomation(): Promise<Record<string, unknown>> {
  const settings = await loadSeoRuntimeSettings();
  const trends = await refreshTrends();
  const gsc = await syncSearchConsole({});
  const indexing = gsc.configured
    ? await inspectStaleIndexStates({ limit: settings.inspectLimit })
    : undefined;
  const submitted = gsc.configured ? await submitSitemap() : undefined;
  const sitemap = gsc.configured ? await listSitemapStatus() : undefined;
  const outcomes = gsc.configured ? await evaluateMetaOutcomes({}) : undefined;
  const summary = await runSeoBatch({ batchSize: settings.batchSize, source: 'manual' });
  const suggestions = await generateBodySuggestions({ batchSize: settings.suggestBatchSize });
  const faq = await generateFaqSuggestions({ batchSize: settings.suggestBatchSize });
  const noindex = gsc.configured
    ? await suggestNoindexForDeadPages({ batchSize: settings.suggestBatchSize * 2 })
    : undefined;
  const landings = await generateOccasionLandings({ limit: 5 });
  const opportunityLandings = gsc.configured
    ? await generateOpportunityLandings({ limit: 5 })
    : undefined;
  const autoAppliedContent = settings.autoApplyContent
    ? await autoApplySafeSeoSuggestions({ limit: settings.suggestBatchSize * 4 })
    : undefined;
  const selfHeal = await runSeoSelfHealing().catch(() => undefined);

  return {
    action: 'full',
    settings,
    trends,
    gsc,
    indexing,
    submitted,
    sitemap,
    outcomes,
    summary,
    suggestions,
    faq,
    autoAppliedContent,
    noindex,
    landings,
    opportunityLandings,
    health: selfHeal?.health,
    selfHeal,
  };
}

/** Poll the detached full-automation run's status/result. */
export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    return NextResponse.json({ data: g.__seoFullRun });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(
      500,
      error instanceof Error ? error.message : 'خطا در دریافت وضعیت اتوماسیون.',
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = readAction(body.action);
    const settings = await loadSeoRuntimeSettings();

    if (action === 'sync_google') {
      const active = await getActiveKeywords();
      const trends = active.length === 0 ? await refreshTrends() : undefined;
      const gsc = await syncSearchConsole({});
      return NextResponse.json({ data: { action, trends, gsc } });
    }

    if (action === 'inspect') {
      const gsc = await syncSearchConsole({});
      const indexing = gsc.configured
        ? await inspectStaleIndexStates({ limit: settings.inspectLimit })
        : undefined;
      return NextResponse.json({ data: { action, gsc, indexing } });
    }

    if (action === 'sitemap') {
      const submitted = await submitSitemap();
      const status = await listSitemapStatus();
      return NextResponse.json({ data: { action, submitted, status } });
    }

    // Full automation is too heavy for a single request (it 504'd at nginx's 60s
    // timeout). Launch it detached and return immediately; the panel polls GET.
    if (g.__seoFullRun?.state === 'running') {
      return NextResponse.json(
        { data: { action, started: false, status: g.__seoFullRun } },
        { status: 202 },
      );
    }
    g.__seoFullRun = { state: 'running', startedAt: new Date().toISOString() };
    void runFullAutomation()
      .then((result) => {
        g.__seoFullRun = {
          state: 'done',
          startedAt: g.__seoFullRun?.startedAt,
          finishedAt: new Date().toISOString(),
          result,
        };
      })
      .catch((err) => {
        g.__seoFullRun = {
          state: 'error',
          startedAt: g.__seoFullRun?.startedAt,
          finishedAt: new Date().toISOString(),
          error: err instanceof Error ? err.message : String(err),
        };
      });

    return NextResponse.json(
      { data: { action, started: true, status: g.__seoFullRun } },
      { status: 202 },
    );
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در اجرای اتوماسیون سئو.');
  }
}
