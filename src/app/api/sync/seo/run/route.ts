import { NextRequest, NextResponse } from 'next/server';
import {
  runSeoBatch,
  generateBodySuggestions,
  generateOccasionLandings,
  generateOpportunityLandings,
  generateFaqSuggestions,
  autoApplySafeSeoSuggestions,
  suggestNoindexForDeadPages,
  evaluateMetaOutcomes,
  runSeoSelfHealing,
} from '@/services/seo/seoEngine';
import { refreshTrends, getActiveKeywords } from '@/services/seo/trendEngine';
import {
  syncSearchConsole,
  inspectStaleIndexStates,
  submitSitemap,
  listSitemapStatus,
} from '@/services/seo/searchConsole';
import { loadSeoRuntimeSettings } from '@/services/seo/seoSettings';

export const runtime = 'nodejs';
// SEO passes hit DeepSeek per page; give the worker room.
export const maxDuration = 300;

/**
 * Autonomous SEO worker tick. Protected by the shared SYNC_API_KEY (middleware),
 * so cron drives it without a human. Refreshes the trend keywords when the store
 * is empty (or ?trends=1 is forced), then optimises a batch of the weakest pages.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    const params = req.nextUrl.searchParams;
    const seoSettings = await loadSeoRuntimeSettings();
    const batchSize = Number(params.get('batch')) || seoSettings.batchSize;

    const active = await getActiveKeywords();
    let trends: { written: number; expired: number } | undefined;
    if (params.get('trends') === '1' || active.length === 0) {
      trends = await refreshTrends();
    }

    // Pull real Google Search Console data so the engine repairs from Google's
    // reality (no-op when GSC isn't configured). Performance every tick is cheap;
    // the rate-limited URL Inspection runs only on ?inspect=1 (e.g. daily).
    const gsc = await syncSearchConsole({});
    let indexing: { inspected: number; error?: string } | undefined;
    if (params.get('inspect') === '1' && gsc.configured) {
      // Inspect the pages we have the least confidence about (handled inside the
      // service so the route never touches the model), bounded by the API quota.
      indexing = await inspectStaleIndexStates({ limit: seoSettings.inspectLimit });
    }

    // Keep Google's view of the sitemap fresh, and surface its health. Daily-ish
    // work, gated behind ?sitemap=1 so the cheap per-tick path stays cheap.
    let sitemap:
      | { submitted: boolean; status?: Awaited<ReturnType<typeof listSitemapStatus>> }
      | undefined;
    if (params.get('sitemap') === '1' && gsc.configured) {
      const submitted = await submitSitemap();
      const status = await listSitemapStatus();
      sitemap = { submitted: submitted.submitted, status };
    }

    // Closed-loop CTR feedback: before optimising anew, auto-revert past meta
    // changes that made real CTR worse. Daily cadence (rides ?suggest=1) and needs
    // GSC, so the engine learns from Google's clicks instead of blindly re-writing.
    const outcomes =
      params.get('suggest') === '1' && gsc.configured ? await evaluateMetaOutcomes({}) : undefined;

    const summary = await runSeoBatch({ batchSize, source: 'auto' });

    // Heavier passes run only when explicitly scheduled (e.g. daily), to bound cost.
    const suggestions =
      params.get('suggest') === '1'
        ? await generateBodySuggestions({ batchSize: seoSettings.suggestBatchSize })
        : undefined;
    // FAQ suggestions ride the same daily `suggest` flag — both await admin approval.
    const faq =
      params.get('suggest') === '1'
        ? await generateFaqSuggestions({ batchSize: seoSettings.suggestBatchSize })
        : undefined;
    // Noindex suggestions need GSC index state, so only when it's configured.
    const noindex =
      params.get('suggest') === '1' && gsc.configured
        ? await suggestNoindexForDeadPages({ batchSize: seoSettings.suggestBatchSize * 2 })
        : undefined;
    const landings = params.get('landing') === '1' ? await generateOccasionLandings({}) : undefined;
    // Opportunity landings target queries already on the edge of page 1, so they
    // need GSC rank data — ride ?landing=1 but only when GSC is configured.
    const opportunityLandings =
      params.get('landing') === '1' && gsc.configured
        ? await generateOpportunityLandings({})
        : undefined;
    const autoAppliedContent =
      params.get('suggest') === '1' && seoSettings.autoApplyContent
        ? await autoApplySafeSeoSuggestions({ limit: seoSettings.suggestBatchSize * 4 })
        : undefined;

    // Active self-healing: check SEO health and, if degraded, auto-run the matching
    // repair (extra optimise batch + push the not-indexed backlog to Google) and
    // alert admins. Rides the daily ?suggest=1 pass; deduped to once/day inside.
    const selfHeal =
      params.get('suggest') === '1' ? await runSeoSelfHealing().catch(() => undefined) : undefined;

    return NextResponse.json({
      ok: true,
      trends,
      gsc,
      indexing,
      sitemap,
      outcomes,
      summary,
      suggestions,
      faq,
      noindex,
      landings,
      opportunityLandings,
      autoAppliedContent,
      health: selfHeal?.health,
      selfHeal,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'seo run failed';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
