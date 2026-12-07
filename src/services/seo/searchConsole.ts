import { google } from 'googleapis';
import { connectMongoose } from '@/lib/mongoose';
import { resolveSiteBaseUrl } from '@/seo/utils/url';
import { SiteConfigModel } from '@/models/settings/SiteConfig';
import { SeoSearchMetricModel } from '@/models/seo/SeoSearchMetric';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';
import {
  buildGoogleTransporterOptions,
  loadGoogleApiProxyUrl,
  loadGoogleApiProxyStatus,
  type GoogleApiProxyStatus,
} from './googleProxy';

/**
 * Google Search Console integration. Pulls real per-page performance (clicks,
 * impressions, position, top queries) and indexing state into `SeoSearchMetric`,
 * which the SEO engine reads to prioritise self-repair from what Google actually
 * does — not just its internal heuristic audit.
 *
 * Auth uses a Google service account (recommended for unattended cron). Store the
 * JSON key in SiteConfig.values.gscServiceAccount (or env GSC_SERVICE_ACCOUNT_JSON)
 * and add that service account's email as a *user* of the GSC property.
 */

const SCOPES = ['https://www.googleapis.com/auth/webmasters.readonly'];
// The Indexing API needs its own write scope. Granted to the same service account.
const INDEXING_SCOPES = ['https://www.googleapis.com/auth/indexing'];

type ServiceAccountKey = { client_email: string; private_key: string };

export type GscCredential = {
  serviceAccount: ServiceAccountKey;
  siteUrl: string; // GSC property, e.g. "http://62.3.41.87/" or a future Padira domain
  googleApiProxyUrl?: string;
};

/** Read GSC credentials from SiteConfig.values, falling back to env. Returns null if unconfigured. */
export async function loadGscCredential(): Promise<GscCredential | null> {
  await connectMongoose();
  const cfg = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
    .select({ values: 1 })
    .lean();
  const values = (cfg?.values ?? {}) as Record<string, unknown>;

  const rawKey =
    (values.gscServiceAccount as string | undefined) ?? process.env.GSC_SERVICE_ACCOUNT_JSON;
  if (!rawKey) return null;

  let serviceAccount: ServiceAccountKey;
  try {
    const parsed = typeof rawKey === 'string' ? JSON.parse(rawKey) : rawKey;
    if (!parsed?.client_email || !parsed?.private_key) return null;
    serviceAccount = {
      client_email: String(parsed.client_email),
      // env-stored keys often have escaped newlines.
      private_key: String(parsed.private_key).replace(/\\n/g, '\n'),
    };
  } catch {
    return null;
  }

  const base = (await resolveSiteBaseUrl())?.toString() ?? 'http://62.3.41.87/';
  const siteUrl = (values.gscSiteUrl as string | undefined) ?? process.env.GSC_SITE_URL ?? base;
  const { url: googleApiProxyUrl } = await loadGoogleApiProxyUrl(values);

  return { serviceAccount, siteUrl, googleApiProxyUrl };
}

export async function isGscConfigured(): Promise<boolean> {
  return (await loadGscCredential()) !== null;
}

function jwtAuth(cred: GscCredential, scopes: string[]) {
  const transporterOptions = buildGoogleTransporterOptions(cred.googleApiProxyUrl);
  return new google.auth.JWT({
    email: cred.serviceAccount.client_email,
    key: cred.serviceAccount.private_key,
    scopes,
    ...(transporterOptions ? { transporterOptions: transporterOptions as any } : {}),
  });
}

function searchConsoleClient(cred: GscCredential) {
  const auth = jwtAuth(cred, SCOPES);
  return google.searchconsole({ version: 'v1', auth });
}

/**
 * Ask Google to (re)crawl URLs via the Indexing API. This is the most direct lever
 * against the not-indexed backlog: instead of waiting for a natural recrawl, we
 * notify Google the moment a page's copy/metadata was repaired.
 *
 * Requires the service account to have the Indexing API scope AND be added as an
 * *Owner* of the GSC property (Search Console → Settings → Users, role: Owner).
 * Quota is ~200 URLs/day, so callers must pass a bounded list.
 */
export async function requestIndexing(
  slugs: string[],
  options: { limit?: number } = {},
): Promise<{ notified: number; error?: string }> {
  const cred = await loadGscCredential();
  if (!cred || !slugs.length) return { notified: 0 };

  const limit = options.limit ?? 100;
  const origin = cred.siteUrl.startsWith('sc-domain:')
    ? `https://${cred.siteUrl.slice('sc-domain:'.length)}`
    : cred.siteUrl.replace(/\/+$/, '');

  const auth = jwtAuth(cred, INDEXING_SCOPES);
  const indexing = google.indexing({ version: 'v3', auth });

  let notified = 0;
  try {
    for (const slug of slugs.slice(0, limit)) {
      const url = `${origin}${slug === '/' ? '/' : slug}`;
      await indexing.urlNotifications.publish({
        requestBody: { url, type: 'URL_UPDATED' },
      });
      notified += 1;
    }
    return { notified };
  } catch (error) {
    return { notified, error: error instanceof Error ? error.message : String(error) };
  }
}

function isoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function siteHostname(siteOrigin: string): string | null {
  if (siteOrigin.startsWith('sc-domain:')) return siteOrigin.slice('sc-domain:'.length);
  try {
    return new URL(siteOrigin).hostname;
  } catch {
    return null;
  }
}

function sameSiteHost(hostname: string, expected: string): boolean {
  const clean = (value: string) => value.toLowerCase().replace(/^www\./, '');
  return clean(hostname) === clean(expected);
}

function preferCanonicalUrl(current: string, next: string): string {
  if (!current) return next;
  try {
    const currentUrl = new URL(current);
    const nextUrl = new URL(next);
    if (currentUrl.protocol === 'http:' && nextUrl.protocol === 'https:') return next;
  } catch {
    // Keep the current URL if either value is malformed.
  }
  return current;
}

/** Map an absolute GSC page URL back onto our route slug (e.g. "/product/foo"). */
function urlToSlug(url: string, siteOrigin: string): string | null {
  try {
    const u = new URL(url);
    const expectedHost = siteHostname(siteOrigin);
    if (!expectedHost || !sameSiteHost(u.hostname, expectedHost)) return null;
    const path = u.pathname.replace(/\/+$/, '') || '/';
    return path;
  } catch {
    return null;
  }
}

type PageRow = {
  slug: string;
  url: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

function mergePageRows(existing: PageRow | undefined, next: PageRow): PageRow {
  if (!existing) return next;
  const impressions = existing.impressions + next.impressions;
  const clicks = existing.clicks + next.clicks;
  const position =
    impressions > 0
      ? (existing.position * existing.impressions + next.position * next.impressions) / impressions
      : next.position || existing.position;
  return {
    ...existing,
    url: preferCanonicalUrl(existing.url, next.url),
    clicks,
    impressions,
    ctr: impressions > 0 ? clicks / impressions : 0,
    position,
  };
}

/** Pull per-page performance for the last `days` (default 30) from the Search Analytics API. */
async function fetchPagePerformance(
  cred: GscCredential,
  days: number,
): Promise<Map<string, PageRow>> {
  const sc = searchConsoleClient(cred);
  const origin = cred.siteUrl.startsWith('sc-domain:')
    ? `https://${cred.siteUrl.slice('sc-domain:'.length)}`
    : cred.siteUrl;

  const res = await sc.searchanalytics.query({
    siteUrl: cred.siteUrl,
    requestBody: {
      startDate: isoDaysAgo(days),
      endDate: isoDaysAgo(1),
      dimensions: ['page'],
      rowLimit: 25_000,
    },
  });

  const out = new Map<string, PageRow>();
  for (const row of res.data.rows ?? []) {
    const url = row.keys?.[0];
    if (!url) continue;
    const slug = urlToSlug(url, origin);
    if (!slug) continue;
    const next = {
      slug,
      url,
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      ctr: row.ctr ?? 0,
      position: row.position ?? 0,
    };
    out.set(slug, mergePageRows(out.get(slug), next));
  }
  return out;
}

type QueryRow = { query: string; clicks: number; impressions: number; position: number };

function mergeQueryRows(existing: QueryRow | undefined, next: QueryRow): QueryRow {
  if (!existing) return next;
  const impressions = existing.impressions + next.impressions;
  const clicks = existing.clicks + next.clicks;
  const position =
    impressions > 0
      ? (existing.position * existing.impressions + next.position * next.impressions) / impressions
      : next.position || existing.position;
  return { query: existing.query, clicks, impressions, position };
}

/** Pull the top queries per page (one extra call) so the LLM can target real demand. */
async function fetchTopQueriesByPage(
  cred: GscCredential,
  days: number,
  origin: string,
): Promise<Map<string, QueryRow[]>> {
  const sc = searchConsoleClient(cred);
  const res = await sc.searchanalytics.query({
    siteUrl: cred.siteUrl,
    requestBody: {
      startDate: isoDaysAgo(days),
      endDate: isoDaysAgo(1),
      dimensions: ['page', 'query'],
      rowLimit: 25_000,
    },
  });

  const byPage = new Map<string, Map<string, QueryRow>>();
  for (const row of res.data.rows ?? []) {
    const url = row.keys?.[0];
    const query = row.keys?.[1];
    if (!url || !query) continue;
    const slug = urlToSlug(url, origin);
    if (!slug) continue;
    const queries = byPage.get(slug) ?? new Map<string, QueryRow>();
    const next = {
      query,
      clicks: row.clicks ?? 0,
      impressions: row.impressions ?? 0,
      position: row.position ?? 0,
    };
    queries.set(query, mergeQueryRows(queries.get(query), next));
    byPage.set(slug, queries);
  }
  // Keep the 5 strongest queries per page.
  const out = new Map<string, QueryRow[]>();
  for (const [slug, queryMap] of byPage) {
    const list = Array.from(queryMap.values());
    list.sort((a, b) => b.impressions - a.impressions);
    out.set(slug, list.slice(0, 5));
  }
  return out;
}

export interface GscSyncSummary {
  configured: boolean;
  pages: number;
  upserted: number;
  /** Labels of the time windows actually pulled (e.g. ["d3","d28","d90"]). */
  windows?: string[];
  error?: string;
}

export type GscWindow = { label: string; days: number };

/**
 * Default time ranges pulled every sync. Short windows surface fresh problems and
 * momentum; long windows give stable demand. The LAST entry is the "primary"
 * window mirrored into the flat metric fields the engine already reads.
 */
export const DEFAULT_GSC_WINDOWS: GscWindow[] = [
  { label: 'd3', days: 3 },
  { label: 'd28', days: 28 },
  { label: 'd90', days: 90 },
];

/**
 * Sync GSC performance into SeoSearchMetric across one or more time ranges.
 *
 * Each window is pulled separately and stored under `windows.<label>`; the
 * primary (largest) window is also mirrored into the flat clicks/impressions/...
 * fields so existing readers (engine signals, dashboard) keep working unchanged.
 * Top queries are pulled once for the primary window (stable demand). Indexing
 * state is enriched lazily by `inspectIndexState` (rate-limited), not here.
 */
export async function syncSearchConsole(
  options: { days?: number; windows?: GscWindow[] } = {},
): Promise<GscSyncSummary> {
  const cred = await loadGscCredential();
  if (!cred) return { configured: false, pages: 0, upserted: 0 };

  await connectMongoose();

  // Back-compat: a bare `days` collapses to a single window.
  const windows: GscWindow[] =
    options.windows ??
    (options.days ? [{ label: `d${options.days}`, days: options.days }] : DEFAULT_GSC_WINDOWS);
  // Primary = widest range (last entry), used for the flat fields + top queries.
  const primary = windows.reduce((a, b) => (b.days >= a.days ? b : a), windows[0]);

  const origin = cred.siteUrl.startsWith('sc-domain:')
    ? `https://${cred.siteUrl.slice('sc-domain:'.length)}`
    : cred.siteUrl;

  try {
    // Pull each window's page performance in series (one GSC property quota).
    const perWindow = new Map<string, Map<string, PageRow>>();
    for (const w of windows) {
      perWindow.set(w.label, await fetchPagePerformance(cred, w.days));
    }
    const queriesByPage = await fetchTopQueriesByPage(cred, primary.days, origin);

    // Union of every slug seen in any window.
    const slugs = new Set<string>();
    for (const map of perWindow.values()) for (const slug of map.keys()) slugs.add(slug);
    if (!slugs.size)
      return { configured: true, pages: 0, upserted: 0, windows: windows.map((w) => w.label) };

    const now = new Date();
    const ops = Array.from(slugs).map((slug) => {
      const windowsField: Record<string, unknown> = {};
      let canonicalUrl = '';
      for (const w of windows) {
        const row = perWindow.get(w.label)?.get(slug);
        if (!row) continue;
        canonicalUrl = preferCanonicalUrl(canonicalUrl, row.url);
        windowsField[w.label] = {
          days: w.days,
          clicks: row.clicks,
          impressions: row.impressions,
          ctr: row.ctr,
          position: row.position,
        };
      }
      const primaryRow = perWindow.get(primary.label)?.get(slug);
      // Flat fields mirror the primary window when present, else any window we have.
      const flat =
        primaryRow ?? windows.map((w) => perWindow.get(w.label)?.get(slug)).find(Boolean);

      return {
        updateOne: {
          filter: { slug },
          update: {
            $set: {
              url: canonicalUrl || flat?.url,
              clicks: flat?.clicks ?? 0,
              impressions: flat?.impressions ?? 0,
              ctr: flat?.ctr ?? 0,
              position: flat?.position ?? 0,
              topQueries: queriesByPage.get(slug) ?? [],
              windows: windowsField,
              syncedAt: now,
            },
          },
          upsert: true,
        },
      };
    });

    await SeoSearchMetricModel.bulkWrite(ops, { ordered: false });
    return {
      configured: true,
      pages: slugs.size,
      upserted: ops.length,
      windows: windows.map((w) => w.label),
    };
  } catch (error) {
    return {
      configured: true,
      pages: 0,
      upserted: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export type GscSignal = {
  /** Higher = more urgent for the engine to repair. 0 when GSC has nothing on it. */
  priority: number;
  indexState: string;
  impressions: number;
  clicks: number;
  position: number;
  /** Real search queries this page surfaces for, to feed the LLM. */
  queries: string[];
};

/**
 * Build a per-slug repair signal from the synced GSC metrics. Used by the SEO
 * engine to prioritise pages by what Google actually does:
 *   - not indexed despite being live  → highest urgency (we want it indexed)
 *   - many impressions but ~no clicks → weak title/description, high upside
 *   - poor average position           → needs stronger on-page targeting
 */
export async function loadGscSignals(): Promise<Map<string, GscSignal>> {
  await connectMongoose();
  const rows = await SeoSearchMetricModel.find()
    .select({
      slug: 1,
      indexState: 1,
      impressions: 1,
      clicks: 1,
      ctr: 1,
      position: 1,
      topQueries: 1,
      windows: 1,
    })
    .lean();

  const map = new Map<string, GscSignal>();
  for (const row of rows as any[]) {
    let priority = 0;

    // Not indexed → strongest signal (these are the bulk of "crawled-not-indexed").
    if (row.indexState === 'crawled_not_indexed' || row.indexState === 'discovered_not_indexed') {
      priority += 100;
    } else if (row.indexState === 'error') {
      priority += 120;
    }

    // High impressions + low CTR → title/description not earning the click.
    const impr = Number(row.impressions) || 0;
    const ctr = Number(row.ctr) || 0;
    if (impr >= 20 && ctr < 0.05) priority += Math.min(60, impr / 5);

    // Stuck on page 2+ for terms it already surfaces for.
    const pos = Number(row.position) || 0;
    if (pos > 10 && impr > 0) priority += 20;

    // Recency momentum (multi-window): a page picking up fresh impressions in the
    // last few days deserves faster attention than its 90-day average suggests —
    // especially if it's also not yet indexed (a fresh discovery problem to fix now).
    const win = row.windows;
    const recent = win instanceof Map ? win.get('d3') : win?.d3;
    const recentImpr = Number(recent?.impressions) || 0;
    if (recentImpr >= 10) {
      priority += Math.min(40, recentImpr / 3);
      const notIndexed =
        row.indexState === 'crawled_not_indexed' || row.indexState === 'discovered_not_indexed';
      if (notIndexed) priority += 30;
    }

    // Rank opportunity: a query already on the edge of page 1 (pos 5–15). Pushing
    // it onto page 1 is the cheapest big win, so boost priority and surface that
    // exact query first so the LLM targets it directly.
    const queries: string[] = Array.isArray(row.topQueries)
      ? row.topQueries.map((q: any) => String(q.query)).filter(Boolean)
      : [];
    const opportunity = (row.topQueries ?? [])
      .filter(
        (q: any) =>
          Number(q.position) >= 5 && Number(q.position) <= 15 && Number(q.impressions) >= 10,
      )
      .sort((a: any, b: any) => Number(b.impressions) - Number(a.impressions))[0];
    if (opportunity) {
      priority += 80;
      const q = String(opportunity.query);
      const rest = queries.filter((x) => x !== q);
      queries.length = 0;
      queries.push(q, ...rest);
    }

    map.set(String(row.slug), {
      priority,
      indexState: String(row.indexState ?? 'unknown'),
      impressions: impr,
      clicks: Number(row.clicks) || 0,
      position: pos,
      queries,
    });
  }
  return map;
}

/**
 * Submit the sitemap to Google so it always knows about the freshest pages.
 * Idempotent — safe to call every run. No-op when GSC isn't configured.
 */
export async function submitSitemap(): Promise<{ submitted: boolean; error?: string }> {
  const cred = await loadGscCredential();
  if (!cred) return { submitted: false };

  const origin = cred.siteUrl.startsWith('sc-domain:')
    ? `https://${cred.siteUrl.slice('sc-domain:'.length)}`
    : cred.siteUrl.replace(/\/+$/, '');
  const sitemapUrl = `${origin}/sitemap.xml`;
  const sc = searchConsoleClient(cred);
  try {
    await sc.sitemaps.submit({ siteUrl: cred.siteUrl, feedpath: sitemapUrl });
    return { submitted: true };
  } catch (error) {
    return { submitted: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/** Read sitemap health (errors/warnings/last download) so the engine can surface problems. */
export async function listSitemapStatus(): Promise<{
  sitemaps: Array<{ path: string; errors: number; warnings: number; lastDownloaded?: string }>;
  error?: string;
}> {
  const cred = await loadGscCredential();
  if (!cred) return { sitemaps: [] };
  const sc = searchConsoleClient(cred);
  try {
    const res = await sc.sitemaps.list({ siteUrl: cred.siteUrl });
    const sitemaps = (res.data.sitemap ?? []).map((s) => ({
      path: String(s.path ?? ''),
      errors: Number(s.errors ?? 0),
      warnings: Number(s.warnings ?? 0),
      lastDownloaded: s.lastDownloaded ?? undefined,
    }));
    return { sitemaps };
  } catch (error) {
    return { sitemaps: [], error: error instanceof Error ? error.message : String(error) };
  }
}

export type RankOpportunity = {
  slug: string;
  query: string;
  position: number;
  impressions: number;
  clicks: number;
};

/**
 * Find the highest-leverage growth opportunities: queries already ranking on the
 * edge of page 1 (position 5–15) with real impressions. Nudging these from page 2
 * to page 1 is the fastest way to win clicks — far cheaper than ranking from zero.
 * Returns one row per (page, query), strongest demand first.
 */
export async function loadRankOpportunities(
  options: { minImpressions?: number; limit?: number } = {},
): Promise<RankOpportunity[]> {
  await connectMongoose();
  const minImpressions = options.minImpressions ?? 10;
  const limit = options.limit ?? 50;

  const rows = await SeoSearchMetricModel.find({ 'topQueries.0': { $exists: true } })
    .select({ slug: 1, topQueries: 1 })
    .lean();

  const out: RankOpportunity[] = [];
  for (const row of rows as any[]) {
    for (const q of row.topQueries ?? []) {
      const position = Number(q.position) || 0;
      const impressions = Number(q.impressions) || 0;
      if (position >= 5 && position <= 15 && impressions >= minImpressions) {
        out.push({
          slug: String(row.slug),
          query: String(q.query),
          position,
          impressions,
          clicks: Number(q.clicks) || 0,
        });
      }
    }
  }
  // Best opportunity = most impressions, closest to page 1.
  out.sort((a, b) => b.impressions - a.impressions || a.position - b.position);
  return out.slice(0, limit);
}

export type DemandQuery = {
  query: string;
  impressions: number;
  clicks: number;
  position: number;
  /** Pages on the store that already surface for this query. */
  pages: number;
};

/**
 * Mine real market demand from the stored GSC query data: aggregate every query
 * the store surfaces for (across all pages) by total impressions. This is what
 * people are actually searching for in Google and finding us via — the strongest
 * signal for what content/keywords to invest in next, with no external feed.
 * Strongest demand first.
 */
export async function loadDemandQueries(
  options: { minImpressions?: number; limit?: number } = {},
): Promise<DemandQuery[]> {
  await connectMongoose();
  const minImpressions = options.minImpressions ?? 5;
  const limit = options.limit ?? 50;

  const rows = await SeoSearchMetricModel.find({ 'topQueries.0': { $exists: true } })
    .select({ topQueries: 1 })
    .lean();

  const byQuery = new Map<string, DemandQuery & { _posWeight: number }>();
  for (const row of rows as any[]) {
    for (const q of row.topQueries ?? []) {
      const query = String(q.query ?? '').trim();
      if (!query) continue;
      const impressions = Number(q.impressions) || 0;
      const clicks = Number(q.clicks) || 0;
      const position = Number(q.position) || 0;
      const existing = byQuery.get(query);
      if (existing) {
        existing.impressions += impressions;
        existing.clicks += clicks;
        existing.pages += 1;
        // Impression-weighted average position across the pages it appears on.
        existing._posWeight += position * impressions;
      } else {
        byQuery.set(query, {
          query,
          impressions,
          clicks,
          position,
          pages: 1,
          _posWeight: position * impressions,
        });
      }
    }
  }

  const out = Array.from(byQuery.values())
    .filter((d) => d.impressions >= minImpressions)
    .map((d) => ({
      query: d.query,
      impressions: d.impressions,
      clicks: d.clicks,
      position: d.impressions > 0 ? d._posWeight / d.impressions : d.position,
      pages: d.pages,
    }));
  out.sort((a, b) => b.impressions - a.impressions);
  return out.slice(0, limit);
}

export interface GscDashboard {
  configured: boolean;
  proxy: GoogleApiProxyStatus;
  lastSyncedAt?: string;
  totals: { clicks: number; impressions: number; pages: number };
  indexing: { indexed: number; notIndexed: number; error: number; unknown: number };
  opportunities: RankOpportunity[];
}

/** Aggregate the synced GSC data for the admin SEO dashboard. */
export async function getGscDashboard(): Promise<GscDashboard> {
  await connectMongoose();
  const cfg = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
    .select({ values: 1 })
    .lean();
  const values = (cfg?.values ?? {}) as Record<string, unknown>;
  const [configured, proxy] = await Promise.all([
    isGscConfigured(),
    loadGoogleApiProxyStatus(values),
  ]);

  const rows = await SeoSearchMetricModel.find()
    .select({ clicks: 1, impressions: 1, indexState: 1, syncedAt: 1 })
    .lean();

  let clicks = 0;
  let impressions = 0;
  let indexed = 0;
  let notIndexed = 0;
  let error = 0;
  let unknown = 0;
  let lastSyncedAt: Date | undefined;

  for (const row of rows as any[]) {
    clicks += Number(row.clicks) || 0;
    impressions += Number(row.impressions) || 0;
    const s = String(row.indexState ?? 'unknown');
    if (s === 'indexed') indexed += 1;
    else if (s === 'crawled_not_indexed' || s === 'discovered_not_indexed' || s === 'excluded')
      notIndexed += 1;
    else if (s === 'error') error += 1;
    else unknown += 1;
    const synced = row.syncedAt ? new Date(row.syncedAt) : undefined;
    if (synced && (!lastSyncedAt || synced > lastSyncedAt)) lastSyncedAt = synced;
  }

  const opportunities = await loadRankOpportunities({ limit: 20 });

  return {
    configured,
    proxy,
    lastSyncedAt: lastSyncedAt?.toISOString(),
    totals: { clicks, impressions, pages: rows.length },
    indexing: { indexed, notIndexed, error, unknown },
    opportunities,
  };
}

export type SearchMetricRow = {
  slug: string;
  url?: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
  indexState: string;
  indexDetail?: string;
  topQueries: QueryRow[];
  syncedAt?: string;
};

export interface SearchConsoleInsights {
  topPages: SearchMetricRow[];
  lowCtrPages: SearchMetricRow[];
  indexingIssues: SearchMetricRow[];
  stalePages: SearchMetricRow[];
}

function toMetricRow(row: any): SearchMetricRow {
  return {
    slug: String(row.slug),
    url: row.url ? String(row.url) : undefined,
    clicks: Number(row.clicks) || 0,
    impressions: Number(row.impressions) || 0,
    ctr: Number(row.ctr) || 0,
    position: Number(row.position) || 0,
    indexState: String(row.indexState ?? 'unknown'),
    indexDetail: row.indexDetail ? String(row.indexDetail) : undefined,
    topQueries: Array.isArray(row.topQueries)
      ? row.topQueries.map((query: any) => ({
          query: String(query.query ?? ''),
          clicks: Number(query.clicks) || 0,
          impressions: Number(query.impressions) || 0,
          position: Number(query.position) || 0,
        }))
      : [],
    syncedAt: row.syncedAt?.toISOString?.() ?? undefined,
  };
}

/**
 * Rows displayed on the admin SEO control page. Kept service-side so the UI
 * never imports Mongoose models and the sorting rules are shared with reports.
 */
export async function getSearchConsoleInsights(limit = 25): Promise<SearchConsoleInsights> {
  await connectMongoose();
  const boundedLimit = Math.min(Math.max(limit, 5), 100);
  const staleBefore = new Date(Date.now() - 48 * 60 * 60_000);

  const projection = {
    slug: 1,
    url: 1,
    clicks: 1,
    impressions: 1,
    ctr: 1,
    position: 1,
    indexState: 1,
    indexDetail: 1,
    topQueries: 1,
    syncedAt: 1,
  };

  const [topPages, lowCtrPages, indexingIssues, stalePages] = await Promise.all([
    SeoSearchMetricModel.find({ impressions: { $gt: 0 } })
      .select(projection)
      .sort({ clicks: -1, impressions: -1 })
      .limit(boundedLimit)
      .lean(),
    SeoSearchMetricModel.find({ impressions: { $gte: 20 }, ctr: { $lt: 0.05 } })
      .select(projection)
      .sort({ impressions: -1, ctr: 1 })
      .limit(boundedLimit)
      .lean(),
    SeoSearchMetricModel.find({
      indexState: { $in: ['crawled_not_indexed', 'discovered_not_indexed', 'excluded', 'error'] },
    })
      .select(projection)
      .sort({ impressions: -1, updatedAt: -1 })
      .limit(boundedLimit)
      .lean(),
    SeoSearchMetricModel.find({
      $or: [{ syncedAt: { $lte: staleBefore } }, { syncedAt: { $exists: false } }],
    })
      .select(projection)
      .sort({ syncedAt: 1, impressions: -1 })
      .limit(boundedLimit)
      .lean(),
  ]);

  return {
    topPages: topPages.map(toMetricRow),
    lowCtrPages: lowCtrPages.map(toMetricRow),
    indexingIssues: indexingIssues.map(toMetricRow),
    stalePages: stalePages.map(toMetricRow),
  };
}

/** Normalise GSC URL Inspection coverageState into our compact indexState enum. */
function coverageToIndexState(coverageState?: string | null, verdict?: string | null): string {
  const s = (coverageState ?? '').toLowerCase();
  if (s.includes('submitted and indexed') || (verdict === 'PASS' && s.includes('index'))) {
    return 'indexed';
  }
  if (s.includes('crawled - currently not indexed')) return 'crawled_not_indexed';
  if (s.includes('discovered - currently not indexed')) return 'discovered_not_indexed';
  if (s.includes('excluded') || s.includes('noindex') || s.includes('blocked')) return 'excluded';
  if (verdict === 'FAIL') return 'error';
  return 'unknown';
}

/**
 * Inspect the pages we're least sure about (unknown or previously not-indexed),
 * worst-impressions first. Keeps the model query inside the service boundary so
 * routes never import the Mongoose model directly.
 */
export async function inspectStaleIndexStates(
  options: { limit?: number } = {},
): Promise<{ inspected: number; error?: string }> {
  await connectMongoose();
  const limit = options.limit ?? 40;
  const slugs = (
    await SeoSearchMetricModel.find({
      // Re-inspect everything we're unsure about OR that Google flagged, so the
      // engine confirms whether a repair + recrawl actually cleared the problem.
      indexState: { $in: ['unknown', 'crawled_not_indexed', 'discovered_not_indexed', 'error'] },
    })
      .sort({ impressions: -1 })
      .select({ slug: 1 })
      .limit(limit)
      .lean()
  ).map((r: any) => String(r.slug));
  return inspectIndexState(slugs, { limit });
}

/**
 * Inspect the live index state of specific slugs via the URL Inspection API and
 * persist it. Bounded (default 25) because this endpoint is heavily rate-limited.
 */
export async function inspectIndexState(
  slugs: string[],
  options: { limit?: number } = {},
): Promise<{ inspected: number; error?: string }> {
  const cred = await loadGscCredential();
  if (!cred) return { inspected: 0 };
  if (!slugs.length) return { inspected: 0 };

  const limit = options.limit ?? 40;
  const origin = cred.siteUrl.startsWith('sc-domain:')
    ? `https://${cred.siteUrl.slice('sc-domain:'.length)}`
    : cred.siteUrl.replace(/\/+$/, '');
  const sc = searchConsoleClient(cred);

  await connectMongoose();
  let inspected = 0;
  try {
    for (const slug of slugs.slice(0, limit)) {
      const inspectionUrl = `${origin}${slug === '/' ? '/' : slug}`;
      const res = await sc.urlInspection.index.inspect({
        requestBody: { inspectionUrl, siteUrl: cred.siteUrl },
      });
      const result = res.data.inspectionResult?.indexStatusResult;
      const indexState = coverageToIndexState(result?.coverageState, result?.verdict);
      await SeoSearchMetricModel.updateOne(
        { slug },
        {
          $set: {
            indexState,
            indexDetail: result?.coverageState ?? undefined,
            syncedAt: new Date(),
          },
          $setOnInsert: { url: inspectionUrl },
        },
        { upsert: true },
      );
      inspected += 1;
    }
    return { inspected };
  } catch (error) {
    return { inspected, error: error instanceof Error ? error.message : String(error) };
  }
}
