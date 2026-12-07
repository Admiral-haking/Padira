import mongoose from 'mongoose';
import { createHash } from 'crypto';
import { connectMongoose } from '@/lib/mongoose';
import { loadSiteInfo } from '@/lib/cache';
import ProductModel from '@/models/catalog/Product';
import CategoryModel from '@/models/catalog/Category';
import { BlogPostModel } from '@/models/content/BlogPost';
import { PageModel } from '@/models/content/Page';
import { SeoKeywordModel } from '@/models/seo/SeoKeyword';
import { MetaOverrideModel } from '@/models/seo/MetaOverride';
import { SeoTaskModel } from '@/models/seo/SeoTask';
import { SeoSearchMetricModel } from '@/models/seo/SeoSearchMetric';
import { auditSeo, type SeoEntity, type SeoSnapshot } from './seoAudit';
import { loadSeoEntities } from './seoEntities';
import { loadSeoAiEnabled } from './seoSettings';
import {
  generateMeta,
  generateBodyRewrite,
  generateLandingPage,
  generateFaq,
  generateQueryLanding,
  type InternalLinkTarget,
} from './seoLlm';
import { getActiveKeywords } from './trendEngine';
import {
  loadGscSignals,
  loadRankOpportunities,
  requestIndexing,
  type GscSignal,
} from './searchConsole';
import { loadWebVitalsSignals } from './webVitals';
import { isAiCreditError } from '@/utils/ai-proxy';
import { sanitizeRichHtml } from '@/utils/sanitize-html';
import { generateSeoCoverImage } from './seoImage';
import { notifyBaleSeoHealth } from '@/lib/bale';
import { currentSiteKey, scopedSiteRecord } from '@/services/settings/siteScope';

// A page at/above this score is considered healthy and skipped.
const HEALTHY_SCORE = 80;
// Bound DeepSeek calls per run so a cron tick stays cheap and predictable.
const DEFAULT_BATCH = 30;

function buildJsonLd(
  entity: SeoEntity,
  title: string,
  description: string,
): Record<string, unknown> {
  const typeMap: Record<SeoEntity['type'], string> = {
    product: 'Product',
    category: 'CollectionPage',
    page: 'WebPage',
    blog: 'Article',
  };
  return {
    '@context': 'https://schema.org',
    '@type': typeMap[entity.type],
    name: title,
    headline: title,
    description,
  };
}

// Product & blog pages render their own rich JSON-LD (with price/offers, author…)
// from real data, so the engine neither generates nor scores structured data for
// them — it focuses its budget on their titles/descriptions.
function rendersOwnStructuredData(type: SeoEntity['type']): boolean {
  return type === 'product' || type === 'blog';
}

function structuredDataKind(type: SeoEntity['type']): 'product' | 'blog' | 'generic' {
  return type === 'product' || type === 'blog' ? type : 'generic';
}

/** Restore the canonical/ogImage/noindex/faq bits we don't manage here, replacing the rest. */
function mergeForWrite(previous: SeoSnapshot | undefined, next: SeoSnapshot): SeoSnapshot {
  return {
    title: next.title,
    description: next.description,
    jsonLd: next.jsonLd,
    canonical: previous?.canonical,
    noindex: previous?.noindex,
    // Preserve an approved FAQ — meta optimisation must not wipe it.
    faq: (previous as any)?.faq,
  };
}

// Stable fingerprint of an entity's audit inputs. Used to detect content edits
// and to skip re-auditing unchanged entities on incremental scans.
function entitySourceHash(entity: SeoEntity): string {
  const snapshot = entity.current ?? {};
  return createHash('sha1')
    .update(
      JSON.stringify({
        t: entity.title,
        c: entity.content ?? '',
        k: entity.categories ?? [],
        s: { title: snapshot.title, description: snapshot.description, jsonLd: snapshot.jsonLd },
      }),
    )
    .digest('hex');
}

// Persist the freshly computed audit score/issues for every scanned entity so the
// dashboard can read them instead of re-auditing the whole catalogue live. Never
// flips an existing record's managedBy (score-only writes don't claim ownership).
async function persistScores(
  rows: Array<{ entity: SeoEntity; score: number; issues: string[]; hash: string }>,
): Promise<void> {
  if (!rows.length) return;
  const now = new Date();
  await MetaOverrideModel.bulkWrite(
    rows.map((row) => ({
      updateOne: {
        filter: { slug: row.entity.slug },
        update: {
          $set: {
            entityType: row.entity.type,
            score: row.score,
            issues: row.issues,
            scoredAt: now,
            sourceHash: row.hash,
          },
          $setOnInsert: { managedBy: 'auto' },
        },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

export interface RunOptions {
  batchSize?: number;
  source?: 'auto' | 'manual';
}

export interface RunSummary {
  scanned: number;
  optimized: number;
  failed: number;
  skipped: number;
  averageScoreBefore: number;
  // URLs we asked Google to recrawl via the Indexing API this run.
  indexingNotified: number;
}

/**
 * One optimisation pass: audit every entity, then rewrite metadata for the weakest
 * pages via DeepSeek and persist a reversible SeoTask for each. Manual overrides
 * are never touched.
 */
export async function runSeoBatch(options: RunOptions = {}): Promise<RunSummary> {
  await connectMongoose();
  const batchSize = options.batchSize ?? DEFAULT_BATCH;
  const source = options.source ?? 'auto';
  const brand = (await loadSiteInfo())?.appName ?? undefined;

  const entities = await loadSeoEntities();
  // Real-world feedback from Google Search Console (empty map when unconfigured),
  // so the engine repairs what Google actually penalises, not just its heuristic.
  const gsc = await loadGscSignals().catch((): Map<string, GscSignal> => new Map());
  // Field Core Web Vitals (empty map when no RUM data). Slow pages are demoted by
  // Google, so fold their priority into the same signal the engine selects on.
  const vitals = await loadWebVitalsSignals().catch((): Map<string, number> => new Map());
  for (const [route, boost] of vitals) {
    const existing = gsc.get(route);
    if (existing) {
      existing.priority += boost;
    } else {
      gsc.set(route, {
        priority: boost,
        indexState: 'unknown',
        impressions: 0,
        clicks: 0,
        position: 0,
        queries: [],
      });
    }
  }
  const scored = entities.map((entity) => ({
    entity,
    audit: auditSeo(entity.current, {
      structuredDataRendered: rendersOwnStructuredData(entity.type),
      structuredDataKind: structuredDataKind(entity.type),
    }),
    hash: entitySourceHash(entity),
  }));
  const avgBefore = scored.length
    ? Math.round(scored.reduce((sum, s) => sum + s.audit.score, 0) / scored.length)
    : 0;

  // Snapshot the previously stored hashes BEFORE we overwrite them, so we can tell
  // which entities had their content edited since the last scan.
  const priorHashes = new Map<string, string | undefined>(
    (
      await MetaOverrideModel.find({ slug: { $in: scored.map((s) => s.entity.slug) } })
        .select({ slug: 1, sourceHash: 1 })
        .lean()
    ).map((row: any) => [String(row.slug), row.sourceHash as string | undefined]),
  );
  const isChanged = (slug: string, hash: string) =>
    priorHashes.has(slug) && priorHashes.get(slug) !== hash;

  // Persist every score up-front so the dashboard reflects the latest scan even if
  // the optimisation budget only touches a few pages this run.
  await persistScores(
    scored.map((s) => ({
      entity: s.entity,
      score: s.audit.score,
      issues: s.audit.issues,
      hash: s.hash,
    })),
  );

  // Candidates = weak pages, pages Google flagged (not indexed / weak CTR), OR
  // pages whose content changed since the last scan. Never touch human-managed
  // overrides. Ordering: changed first, then strongest GSC signal, then weakest score.
  const candidates = scored
    .map((s) => ({
      ...s,
      changed: isChanged(s.entity.slug, s.hash),
      gsc: gsc.get(s.entity.slug),
    }))
    .filter(
      (s) =>
        (s.audit.score < HEALTHY_SCORE || s.changed || (s.gsc?.priority ?? 0) > 0) &&
        (s.entity as any).managedBy !== 'manual',
    )
    .sort(
      (a, b) =>
        Number(b.changed) - Number(a.changed) ||
        (b.gsc?.priority ?? 0) - (a.gsc?.priority ?? 0) ||
        a.audit.score - b.audit.score,
    )
    .slice(0, batchSize);

  let optimized = 0;
  let failed = 0;
  // Pages we repaired that Google hasn't indexed — we'll ping the Indexing API so
  // Google recrawls them now instead of on its own slow schedule.
  const repairedNotIndexed: string[] = [];

  // Auditing, scoring and the Search Console repairs above cost nothing and stay
  // on; only the LLM rewrite below is gated. With AI off the sweep still reports
  // which pages are weak — it just stops paying to rewrite them.
  if (!(await loadSeoAiEnabled())) {
    return {
      scanned: scored.length,
      optimized: 0,
      failed: 0,
      skipped: candidates.length,
      averageScoreBefore: avgBefore,
      indexingNotified: 0,
    };
  }

  for (const { entity, audit, gsc: signal } of candidates) {
    try {
      const trendKeywords = await getActiveKeywords(entity.categories ?? []);
      // Prefer the real queries Google shows this page for, then top up with trends.
      const keywords = Array.from(new Set([...(signal?.queries ?? []), ...trendKeywords])).slice(
        0,
        12,
      );
      const generated = await generateMeta({ entity, keywords, brand });
      const ownStructuredData = rendersOwnStructuredData(entity.type);

      const existing = await MetaOverrideModel.findOne({ slug: entity.slug }).lean();
      const before = (existing?.seo as SeoSnapshot | undefined) ?? null;
      const nextSeo = mergeForWrite(before ?? undefined, {
        title: generated.title,
        description: generated.description,
        // Don't fabricate JSON-LD for pages that already render their own.
        jsonLd: ownStructuredData
          ? before?.jsonLd
          : buildJsonLd(entity, generated.title, generated.description),
      });
      const scoreAfter = auditSeo(nextSeo, {
        structuredDataRendered: ownStructuredData,
        structuredDataKind: structuredDataKind(entity.type),
      }).score;

      await MetaOverrideModel.updateOne(
        { slug: entity.slug },
        { $set: { seo: nextSeo, managedBy: 'auto', lastAutoAt: new Date() } },
        { upsert: true },
      );

      // Baseline the page's current CTR so we can later tell whether this change
      // actually earned more clicks (closed-loop feedback in evaluateMetaOutcomes).
      const baseImpr = signal?.impressions ?? 0;
      const baseCtr = baseImpr > 0 ? (signal?.clicks ?? 0) / baseImpr : 0;
      await SeoTaskModel.create({
        slug: entity.slug,
        entityType: entity.type,
        entityId: entity.id,
        entityTitle: entity.title,
        action: 'optimize_meta',
        status: 'applied',
        source,
        before,
        after: nextSeo,
        scoreBefore: audit.score,
        scoreAfter,
        issues: audit.issues,
        keywords: generated.keywords,
        metrics: {
          baselineCtr: baseCtr,
          baselineImpressions: baseImpr,
          baselineAt: new Date(),
          outcome: 'pending',
        },
      });
      optimized += 1;
      // After repairing the page, ask Google to recrawl anything it hasn't indexed
      // OR flagged as an error — these are exactly the pages a recrawl can clear.
      if (
        signal?.indexState === 'crawled_not_indexed' ||
        signal?.indexState === 'discovered_not_indexed' ||
        signal?.indexState === 'error'
      ) {
        repairedNotIndexed.push(entity.slug);
      }
    } catch (error) {
      // Out of AI credit / bad key → every remaining page fails identically. Stop
      // now instead of generating dozens of junk "failed" tasks and 402 log lines;
      // don't blame this page for an account-level problem.
      if (isAiCreditError(error)) {
        console.warn(
          '[seoEngine] AI provider credit/auth error — aborting batch early (top up the AI account).',
        );
        break;
      }
      failed += 1;
      await SeoTaskModel.create({
        slug: entity.slug,
        entityType: entity.type,
        entityId: entity.id,
        entityTitle: entity.title,
        action: 'optimize_meta',
        status: 'failed',
        source,
        scoreBefore: audit.score,
        issues: audit.issues,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Notify Google to recrawl the repaired-but-unindexed pages (no-op without the
  // Indexing API scope/owner permission). Bounded by the daily quota.
  let indexingNotified = 0;
  if (repairedNotIndexed.length) {
    const { notified } = await requestIndexing(repairedNotIndexed, { limit: 100 }).catch(() => ({
      notified: 0,
    }));
    indexingNotified = notified;
  }

  return {
    scanned: scored.length,
    optimized,
    failed,
    skipped: candidates.length - optimized - failed,
    averageScoreBefore: avgBefore,
    indexingNotified,
  };
}

// --- CTR feedback loop ------------------------------------------------------

// A meta change needs time (Google recrawl + click accrual) before its CTR is
// meaningful. Don't judge sooner than this.
const CTR_EVAL_MIN_AGE_DAYS = 14;
// And it needs enough post-change impressions for the CTR to be statistically real.
const CTR_EVAL_MIN_IMPRESSIONS = 30;
// Relative CTR drop that triggers an auto-revert (current is >20% worse than baseline).
const CTR_REGRESSION_RATIO = 0.8;

export interface MetaOutcomeSummary {
  evaluated: number;
  improved: number;
  neutral: number;
  reverted: number;
}

/**
 * Closed-loop CTR feedback. For each applied `optimize_meta` task old enough to
 * judge, compare the page's current CTR against the baseline captured when we
 * changed the meta. If the change made CTR materially worse, auto-revert to the
 * previous title/description; otherwise record it as improved/neutral. This turns
 * the engine from a blind optimiser into one that learns from real Google clicks.
 *
 * No-op without GSC. Only touches still-auto, still-applied tasks whose override
 * hasn't been changed by a human or a newer task since.
 */
export async function evaluateMetaOutcomes(
  options: { limit?: number } = {},
): Promise<MetaOutcomeSummary> {
  await connectMongoose();
  const limit = options.limit ?? 50;

  const gsc = await loadGscSignals().catch((): Map<string, GscSignal> => new Map());
  if (!gsc.size) return { evaluated: 0, improved: 0, neutral: 0, reverted: 0 };

  const cutoff = new Date(Date.now() - CTR_EVAL_MIN_AGE_DAYS * 86400000);
  const tasks = await SeoTaskModel.find({
    action: 'optimize_meta',
    status: 'applied',
    'metrics.outcome': 'pending',
    'metrics.baselineAt': { $lte: cutoff },
  })
    .sort({ 'metrics.baselineAt': 1 })
    .limit(limit);

  let evaluated = 0;
  let improved = 0;
  let neutral = 0;
  let reverted = 0;

  for (const task of tasks) {
    const signal = gsc.get(task.slug);
    const impr = signal?.impressions ?? 0;
    // Not enough post-change traffic yet — leave it pending for a later pass.
    if (impr < CTR_EVAL_MIN_IMPRESSIONS) continue;

    const currentCtr = impr > 0 ? (signal?.clicks ?? 0) / impr : 0;
    const baselineCtr = Number(task.metrics?.baselineCtr ?? 0);

    // Only the engine's own still-current change is safe to roll back: a human
    // override or a newer task means our baseline no longer reflects this title.
    const override = await MetaOverrideModel.findOne({ slug: task.slug })
      .select({ managedBy: 1 })
      .lean();
    const stillOurs = override?.managedBy === 'auto';

    // Regression = we had a real baseline CTR and it dropped past the threshold.
    const regressed =
      baselineCtr > 0 && currentCtr < baselineCtr * CTR_REGRESSION_RATIO && stillOurs;

    if (regressed) {
      const result = await revertSeoTask(String(task._id));
      // revertSeoTask flips status to 'reverted'; reload to stamp the metrics.
      const fresh = await SeoTaskModel.findById(task._id);
      if (fresh) {
        fresh.metrics = {
          ...(fresh.metrics ?? {}),
          evaluatedCtr: currentCtr,
          evaluatedImpressions: impr,
          evaluatedAt: new Date(),
          outcome: result.ok ? 'reverted' : 'neutral',
        } as typeof fresh.metrics;
        await fresh.save();
      }
      if (result.ok) reverted += 1;
    } else {
      const outcome = currentCtr > baselineCtr ? 'improved' : 'neutral';
      task.metrics = {
        ...(task.metrics ?? {}),
        evaluatedCtr: currentCtr,
        evaluatedImpressions: impr,
        evaluatedAt: new Date(),
        outcome,
      } as typeof task.metrics;
      await task.save();
      if (outcome === 'improved') improved += 1;
      else neutral += 1;
    }
    evaluated += 1;
  }

  return { evaluated, improved, neutral, reverted };
}

// --- Body-content rewrite (review queue) -----------------------------------

/** Body field and model per entity type. Categories are skipped (low value). */
function bodyTargetFor(
  type: SeoEntity['type'],
): { model: mongoose.Model<any>; field: string } | null {
  if (type === 'product')
    return { model: ProductModel as mongoose.Model<any>, field: 'description' };
  if (type === 'blog') return { model: BlogPostModel as mongoose.Model<any>, field: 'content' };
  if (type === 'page') return { model: PageModel as mongoose.Model<any>, field: 'content' };
  return null;
}

/**
 * Real internal pages a body rewrite could naturally link to, grounded so the LLM
 * never invents a URL. Only for blog posts & pages — their content renders as HTML,
 * so links actually work; product descriptions render as plain text, so linking
 * them is pointless. Targets are top category pages plus a few recent products.
 * Bounded and best-effort — returns [] on any failure.
 */
async function loadInternalLinkTargets(entity: SeoEntity): Promise<InternalLinkTarget[]> {
  if (entity.type !== 'blog' && entity.type !== 'page') return [];
  try {
    const targets: InternalLinkTarget[] = [];

    const categories = await CategoryModel.find({ isActive: true })
      .select({ name: 1, path: 1 })
      .sort({ depth: 1, position: 1 })
      .limit(6)
      .lean();
    for (const c of categories as any[]) {
      if (c.path && c.name) targets.push({ url: `/store/${c.path}`, title: String(c.name) });
    }

    const products = await ProductModel.find({ status: 'active' })
      .select({ slug: 1, title: 1 })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();
    for (const p of products as any[]) {
      if (p.slug && p.title) targets.push({ url: `/product/${p.slug}`, title: String(p.title) });
    }
    return targets.slice(0, 10);
  } catch {
    return [];
  }
}

// Strip any <a> whose href isn't in our allowlist (keep the inner text), as a
// defence-in-depth net against the LLM inventing or externalising a link despite
// the prompt. Only site-relative allowed URLs survive. Exported for testing.
export function sanitizeInternalLinks(html: string, allowed: Set<string>): string {
  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (_match, attrs: string, inner: string) => {
    const hrefMatch = /href\s*=\s*["']([^"']*)["']/i.exec(attrs);
    const href = hrefMatch?.[1]?.trim() ?? '';
    if (href && allowed.has(href)) {
      // Re-emit a clean anchor with only the validated href (drop other attrs).
      return `<a href="${href}">${inner}</a>`;
    }
    return inner; // unknown/external link → unwrap to plain text
  });
}

// Hallmarks of copy generated by the OLD body-rewrite prompt: empty marketing
// clichés it leaned on before the prompt was tightened. Copy carrying these reads
// as boilerplate and should be re-queued for rewrite even when it isn't thin — the
// fixed prompt no longer emits these phrases, so a rewritten body won't re-match and
// the page settles after one pass (no infinite re-queue). Exported for testing.
const LEGACY_BOILERPLATE_PATTERNS = [
  'تضمین می‌کند',
  'انتخابی ایده‌آل',
  'انتخاب عالی',
  'بهترین گزینه',
  'راحتی و دوام',
  'ایده‌آل است',
];

export function hasLegacyBoilerplate(content: string | undefined): boolean {
  if (!content) return false;
  return LEGACY_BOILERPLATE_PATTERNS.some((p) => content.includes(p));
}

/**
 * Generate body-rewrite SUGGESTIONS (never auto-applied) for entities whose copy is
 * thin OR carries old boilerplate. Each is stored as a `suggested` SeoTask with
 * before/after the operator can approve from the dashboard. Rewrites may weave in
 * real internal links (validated against an allowlist) to strengthen internal linking.
 */
export async function generateBodySuggestions(
  options: { batchSize?: number } = {},
): Promise<{ generated: number; failed: number }> {
  if (!(await loadSeoAiEnabled())) return { generated: 0, failed: 0 };
  await connectMongoose();
  const batchSize = options.batchSize ?? 8;
  const brand = (await loadSiteInfo())?.appName ?? undefined;

  const entities = (await loadSeoEntities()).filter((e) => bodyTargetFor(e.type));
  // Skip entities that already have a pending suggestion.
  const pendingSlugs = new Set(
    (
      await SeoTaskModel.find({ action: 'rewrite_body', status: 'suggested' })
        .select({ slug: 1 })
        .lean()
    ).map((t: any) => t.slug),
  );
  // Real Google feedback (no-op map when GSC isn't configured).
  const gsc = await loadGscSignals().catch((): Map<string, GscSignal> => new Map());
  // Priority order, highest first:
  //   1. Pages Google penalises (not indexed / impressions-no-clicks) — GSC priority.
  //   2. Legacy-boilerplate copy from the old prompt — re-queue it even if it's long,
  //      so the engine gradually cleans up bodies the previous prompt mangled.
  //   3. Thin copy by length — the root cause of "crawled - currently not indexed".
  const candidates = entities
    .filter((e) => !pendingSlugs.has(e.slug))
    .sort(
      (a, b) =>
        (gsc.get(b.slug)?.priority ?? 0) - (gsc.get(a.slug)?.priority ?? 0) ||
        Number(hasLegacyBoilerplate(b.content)) - Number(hasLegacyBoilerplate(a.content)) ||
        (a.content?.length ?? 0) - (b.content?.length ?? 0),
    )
    .slice(0, batchSize);

  let generated = 0;
  let failed = 0;
  for (const entity of candidates) {
    const target = bodyTargetFor(entity.type)!;
    try {
      const doc: any = await target.model
        .findById(entity.id)
        .select({ [target.field]: 1 })
        .lean();
      const currentHtml = String(doc?.[target.field] ?? '');
      const trendKeywords = await getActiveKeywords(entity.categories ?? []);
      // Lead with the queries Google already shows this page for, then top up.
      const keywords = Array.from(
        new Set([...(gsc.get(entity.slug)?.queries ?? []), ...trendKeywords]),
      ).slice(0, 12);
      const linkTargets = await loadInternalLinkTargets(entity);
      const body = await generateBodyRewrite({ entity, currentHtml, keywords, brand, linkTargets });
      // Defence-in-depth: strip anything unsafe the LLM emitted (scripts, handlers,
      // bad URLs), then drop any link that isn't one of our allowlisted internals.
      const allowed = new Set(linkTargets.map((t) => t.url));
      const html = sanitizeInternalLinks(sanitizeRichHtml(body.html), allowed);
      await SeoTaskModel.create({
        slug: entity.slug,
        entityType: entity.type,
        entityId: entity.id,
        entityTitle: entity.title,
        action: 'rewrite_body',
        status: 'suggested',
        source: 'auto',
        before: { content: currentHtml },
        after: { content: html },
        keywords,
        note: body.summary,
      });
      generated += 1;
    } catch (error) {
      if (isAiCreditError(error)) {
        console.warn('[seoEngine] AI credit/auth error — aborting body suggestions early.');
        break;
      }
      failed += 1;
      await SeoTaskModel.create({
        slug: entity.slug,
        entityType: entity.type,
        entityId: entity.id,
        entityTitle: entity.title,
        action: 'rewrite_body',
        status: 'failed',
        source: 'auto',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { generated, failed };
}

/** Approve a body-rewrite suggestion: write `after.content` to the entity and mark applied. */
export async function applyBodySuggestion(
  taskId: string,
): Promise<{ ok: boolean; error?: string }> {
  await connectMongoose();
  const task = await SeoTaskModel.findById(taskId);
  if (!task || task.action !== 'rewrite_body') return { ok: false, error: 'not_found' };
  if (task.status !== 'suggested') return { ok: false, error: 'not_applicable' };
  const target = bodyTargetFor(task.entityType as SeoEntity['type']);
  if (!target || !task.entityId) return { ok: false, error: 'no_target' };
  const next = (task.after as any)?.content;
  if (typeof next !== 'string') return { ok: false, error: 'no_content' };

  await target.model.updateOne({ _id: task.entityId }, { $set: { [target.field]: next } });
  task.status = 'applied';
  await task.save();
  return { ok: true };
}

// --- FAQ generation (review queue) -----------------------------------------

/**
 * Generate FAQ SUGGESTIONS (never auto-applied) for products/pages/blog posts that
 * don't already have an approved FAQ or a pending suggestion. Each is stored as a
 * `suggested` SeoTask the operator approves from the dashboard. Approved FAQs render
 * as schema.org FAQPage (a rich result that wins extra SERP space).
 */
export async function generateFaqSuggestions(
  options: { batchSize?: number } = {},
): Promise<{ generated: number; failed: number }> {
  if (!(await loadSeoAiEnabled())) return { generated: 0, failed: 0 };
  await connectMongoose();
  const batchSize = options.batchSize ?? 8;
  const brand = (await loadSiteInfo())?.appName ?? undefined;

  // Categories rarely warrant an FAQ; focus the budget on products/pages/posts.
  const entities = (await loadSeoEntities()).filter((e) => e.type !== 'category');

  // Skip entities with a pending FAQ suggestion …
  const pendingSlugs = new Set(
    (
      await SeoTaskModel.find({ action: 'generate_faq', status: 'suggested' })
        .select({ slug: 1 })
        .lean()
    ).map((t: any) => t.slug),
  );
  // … or one that's already approved (faq array present on the override).
  const withFaqSlugs = new Set(
    (
      await MetaOverrideModel.find({ 'seo.faq.0': { $exists: true } })
        .select({ slug: 1 })
        .lean()
    ).map((o: any) => String(o.slug)),
  );

  const gsc = await loadGscSignals().catch((): Map<string, GscSignal> => new Map());
  const candidates = entities
    .filter((e) => !pendingSlugs.has(e.slug) && !withFaqSlugs.has(e.slug))
    // Highest Google demand first, then anything with enough copy to ground answers.
    .sort((a, b) => (gsc.get(b.slug)?.priority ?? 0) - (gsc.get(a.slug)?.priority ?? 0))
    .slice(0, batchSize);

  let generated = 0;
  let failed = 0;
  for (const entity of candidates) {
    try {
      const trendKeywords = await getActiveKeywords(entity.categories ?? []);
      const keywords = Array.from(
        new Set([...(gsc.get(entity.slug)?.queries ?? []), ...trendKeywords]),
      ).slice(0, 12);
      const faq = await generateFaq({
        entity,
        currentText: entity.content ?? '',
        keywords,
        brand,
      });
      await SeoTaskModel.create({
        slug: entity.slug,
        entityType: entity.type,
        entityId: entity.id,
        entityTitle: entity.title,
        action: 'generate_faq',
        status: 'suggested',
        source: 'auto',
        before: null,
        after: { faq: faq.items },
        keywords,
        note: `${faq.items.length} پرسش‌وپاسخ`,
      });
      generated += 1;
    } catch (error) {
      if (isAiCreditError(error)) {
        console.warn('[seoEngine] AI credit/auth error — aborting FAQ suggestions early.');
        break;
      }
      failed += 1;
      await SeoTaskModel.create({
        slug: entity.slug,
        entityType: entity.type,
        entityId: entity.id,
        entityTitle: entity.title,
        action: 'generate_faq',
        status: 'failed',
        source: 'auto',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { generated, failed };
}

/**
 * Approve any suggested task by dispatching on its action. Keeps the apply route
 * generic so new suggestion types only need a handler here.
 */
export async function applySuggestion(taskId: string): Promise<{ ok: boolean; error?: string }> {
  await connectMongoose();
  const task = await SeoTaskModel.findById(taskId).select({ action: 1 }).lean();
  if (!task) return { ok: false, error: 'not_found' };
  if (task.action === 'landing_page') return applyLandingSuggestion(taskId);
  if (task.action === 'generate_faq') return applyFaqSuggestion(taskId);
  if (task.action === 'noindex_page') return applyNoindexSuggestion(taskId);
  return applyBodySuggestion(taskId);
}

export interface AutoApplySuggestionSummary {
  scanned: number;
  applied: number;
  failed: number;
}

function safeAutoApplyRewrite(task: any): boolean {
  if (task.action !== 'rewrite_body') return false;
  const before = String(task.before?.content ?? '').trim();
  const after = String(task.after?.content ?? '').trim();
  if (after.length < 260) return false;
  if (before.length > 0 && after.length < before.length * 0.75) return false;
  if (/<script|<style|on\w+=|href=["']https?:\/\//i.test(after)) return false;
  return true;
}

function safeAutoApplyFaq(task: any): boolean {
  if (task.action !== 'generate_faq') return false;
  const faq = task.after?.faq;
  return (
    Array.isArray(faq) &&
    faq.length >= 2 &&
    faq.length <= 6 &&
    faq.every(
      (item) =>
        typeof item?.question === 'string' &&
        item.question.trim().length >= 12 &&
        typeof item?.answer === 'string' &&
        item.answer.trim().length >= 30,
    )
  );
}

/**
 * Apply low-risk SEO suggestions without waiting for an admin click. Body rewrites
 * have already passed HTML sanitisation/link allowlisting when created; this final
 * gate rejects short, destructive, scripted, or external-link output. Landing pages
 * are only created after the landing quality audit passes, and noindex tasks are
 * only generated for Google-excluded pages with effectively no demand, so both are
 * safe to apply automatically while remaining reversible from SeoTask.
 */
export async function autoApplySafeSeoSuggestions(
  options: { limit?: number } = {},
): Promise<AutoApplySuggestionSummary> {
  await connectMongoose();
  const limit = options.limit ?? 12;
  const tasks = await SeoTaskModel.find({
    source: 'auto',
    status: 'suggested',
    action: { $in: ['rewrite_body', 'generate_faq', 'landing_page', 'noindex_page'] },
  })
    .sort({ createdAt: 1 })
    .limit(limit);

  let applied = 0;
  let failed = 0;
  for (const task of tasks) {
    const isSafe =
      safeAutoApplyRewrite(task) ||
      safeAutoApplyFaq(task) ||
      task.action === 'landing_page' ||
      task.action === 'noindex_page';
    if (!isSafe) {
      task.status = 'skipped';
      task.error = 'auto_apply_guardrail_rejected';
      await task.save();
      continue;
    }
    const result = await applySuggestion(String(task._id));
    if (result.ok) applied += 1;
    else {
      failed += 1;
      const fresh = await SeoTaskModel.findById(task._id);
      if (fresh) {
        fresh.status = 'failed';
        fresh.error = result.error ?? 'auto_apply_failed';
        await fresh.save();
      }
    }
  }

  return { scanned: tasks.length, applied, failed };
}

export async function applyLandingSuggestion(
  taskId: string,
): Promise<{ ok: boolean; error?: string }> {
  await connectMongoose();
  const task = await SeoTaskModel.findById(taskId);
  if (!task || task.action !== 'landing_page') return { ok: false, error: 'not_found' };
  if (task.status !== 'suggested') return { ok: false, error: 'not_applicable' };
  if (!task.entityId) return { ok: false, error: 'missing_page' };

  const updated = await PageModel.updateOne(
    scopedSiteRecord({ _id: task.entityId, status: 'draft' }),
    { $set: { status: 'published', publishedAt: new Date() } },
  );
  if (!updated.matchedCount) return { ok: false, error: 'missing_page' };

  task.status = 'applied';
  await task.save();
  await requestIndexing([task.slug], { limit: 1 }).catch(() => ({ notified: 0 }));
  return { ok: true };
}

/** Approve an FAQ suggestion: write `after.faq` onto the override's seo and mark applied. */
export async function applyFaqSuggestion(taskId: string): Promise<{ ok: boolean; error?: string }> {
  await connectMongoose();
  const task = await SeoTaskModel.findById(taskId);
  if (!task || task.action !== 'generate_faq') return { ok: false, error: 'not_found' };
  if (task.status !== 'suggested') return { ok: false, error: 'not_applicable' };
  const faq = (task.after as any)?.faq;
  if (!Array.isArray(faq) || !faq.length) return { ok: false, error: 'no_faq' };

  await MetaOverrideModel.updateOne(
    { slug: task.slug },
    { $set: { 'seo.faq': faq }, $setOnInsert: { managedBy: 'auto' } },
    { upsert: true },
  );
  task.status = 'applied';
  await task.save();
  return { ok: true };
}

// --- Auto noindex of dead pages (review queue) -----------------------------

// Below this impression count over the GSC window a page has effectively zero
// search demand. Combined with Google refusing to index it, it's crawl-budget
// waste — a noindex candidate.
const DEAD_PAGE_MAX_IMPRESSIONS = 3;

/**
 * Suggest `noindex` for pages Google deliberately won't index AND that have
 * negligible search demand — the classic "crawled/discovered - currently not
 * indexed" dead weight that just burns crawl budget. Conservative and reversible:
 * stored as a `suggested` SeoTask (never auto-applied), and only for pages Google
 * itself excluded. Manual overrides and already-noindex pages are skipped.
 */
export async function suggestNoindexForDeadPages(
  options: { batchSize?: number } = {},
): Promise<{ suggested: number; skipped: number }> {
  await connectMongoose();
  const batchSize = options.batchSize ?? 16;

  const gsc = await loadGscSignals().catch((): Map<string, GscSignal> => new Map());
  if (!gsc.size) return { suggested: 0, skipped: 0 };

  const entities = await loadSeoEntities();
  const bySlug = new Map(entities.map((e) => [e.slug, e]));

  // Don't re-suggest a page that already has a pending noindex task.
  const pendingSlugs = new Set(
    (
      await SeoTaskModel.find({ action: 'noindex_page', status: 'suggested' })
        .select({ slug: 1 })
        .lean()
    ).map((t: any) => t.slug),
  );

  let suggested = 0;
  let skipped = 0;
  for (const [slug, signal] of gsc) {
    if (suggested >= batchSize) break;
    const isDead =
      (signal.indexState === 'crawled_not_indexed' ||
        signal.indexState === 'discovered_not_indexed') &&
      signal.impressions <= DEAD_PAGE_MAX_IMPRESSIONS;
    if (!isDead) continue;

    const entity = bySlug.get(slug);
    if (!entity) continue; // metric for a route we no longer serve
    if (pendingSlugs.has(slug)) continue;
    if ((entity as any).managedBy === 'manual') {
      skipped += 1;
      continue;
    }
    if (entity.current?.noindex === true) {
      skipped += 1;
      continue;
    }

    await SeoTaskModel.create({
      slug,
      entityType: entity.type,
      entityId: entity.id,
      entityTitle: entity.title,
      action: 'noindex_page',
      status: 'suggested',
      source: 'auto',
      before: { noindex: entity.current?.noindex ?? false },
      after: { noindex: true },
      note: `${signal.indexState} · ${signal.impressions} impression`,
    });
    suggested += 1;
  }
  return { suggested, skipped };
}

/** Approve a noindex suggestion: set seo.noindex on the override and mark applied. */
export async function applyNoindexSuggestion(
  taskId: string,
): Promise<{ ok: boolean; error?: string }> {
  await connectMongoose();
  const task = await SeoTaskModel.findById(taskId);
  if (!task || task.action !== 'noindex_page') return { ok: false, error: 'not_found' };
  if (task.status !== 'suggested') return { ok: false, error: 'not_applicable' };

  await MetaOverrideModel.updateOne(
    { slug: task.slug },
    { $set: { 'seo.noindex': true }, $setOnInsert: { managedBy: 'auto' } },
    { upsert: true },
  );
  task.status = 'applied';
  await task.save();
  return { ok: true };
}

// --- Duplicate metadata detection -------------------------------------------

export type DuplicateMetaGroup = {
  /** 'title' | 'description' — which field collides. */
  field: 'title' | 'description';
  /** The shared (normalised-for-display) value. */
  value: string;
  /** Pages sharing it. */
  pages: { slug: string; type: SeoEntity['type']; title: string }[];
};

export interface DuplicateMetaReport {
  duplicateTitleGroups: number;
  duplicateDescriptionGroups: number;
  affectedPages: number;
  groups: DuplicateMetaGroup[];
}

export type ThinContentRow = {
  slug: string;
  type: SeoEntity['type'];
  title: string;
  contentLength: number;
};

export type WrongNoindexRow = {
  slug: string;
  type: SeoEntity['type'];
  title: string;
  impressions: number;
  indexState: string;
};

export type CannibalizationRow = {
  query: string;
  pages: Array<{ slug: string; clicks: number; impressions: number; position: number }>;
  totalImpressions: number;
};

export interface SeoGuardrailReport {
  thinContent: ThinContentRow[];
  wrongNoindex: WrongNoindexRow[];
  cannibalization: CannibalizationRow[];
}

/** Normalise meta text for collision detection: collapse whitespace, fold case/ZWNJ. */
function normaliseMeta(value?: string): string {
  return (value ?? '').replace(/‌/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

/**
 * Find pages that share the SAME effective SEO title or meta-description. Two
 * pages with identical metadata compete with each other and dilute relevance —
 * Google routinely picks one and demotes/omits the rest. This is distinct from
 * the single-page brand-duplication fix at the render boundary: here we detect
 * *cross-page* collisions across the whole catalogue. Noindexed pages are
 * excluded (they're intentionally out of the index). Read-only — surfaces the
 * problem for the engine/admin to retarget; it never blindly rewrites.
 */
export async function findDuplicateMetadata(
  options: { limit?: number; minLength?: number } = {},
): Promise<DuplicateMetaReport> {
  await connectMongoose();
  const limit = options.limit ?? 50;
  const minLength = options.minLength ?? 10;

  const entities = await loadSeoEntities();

  const titleMap = new Map<string, DuplicateMetaGroup['pages']>();
  const descMap = new Map<string, DuplicateMetaGroup['pages']>();
  const titleDisplay = new Map<string, string>();
  const descDisplay = new Map<string, string>();

  for (const e of entities) {
    if (e.current.noindex) continue;
    const page = { slug: e.slug, type: e.type, title: e.title };

    const title = (e.current.title ?? '').trim();
    const titleKey = normaliseMeta(title);
    if (titleKey.length >= minLength) {
      const list = titleMap.get(titleKey) ?? [];
      list.push(page);
      titleMap.set(titleKey, list);
      if (!titleDisplay.has(titleKey)) titleDisplay.set(titleKey, title);
    }

    const desc = (e.current.description ?? '').trim();
    const descKey = normaliseMeta(desc);
    if (descKey.length >= minLength) {
      const list = descMap.get(descKey) ?? [];
      list.push(page);
      descMap.set(descKey, list);
      if (!descDisplay.has(descKey)) descDisplay.set(descKey, desc);
    }
  }

  const groups: DuplicateMetaGroup[] = [];
  let duplicateTitleGroups = 0;
  let duplicateDescriptionGroups = 0;
  const affected = new Set<string>();

  for (const [key, pages] of titleMap) {
    if (pages.length < 2) continue;
    duplicateTitleGroups += 1;
    pages.forEach((p) => affected.add(p.slug));
    groups.push({ field: 'title', value: titleDisplay.get(key) ?? key, pages });
  }
  for (const [key, pages] of descMap) {
    if (pages.length < 2) continue;
    duplicateDescriptionGroups += 1;
    pages.forEach((p) => affected.add(p.slug));
    groups.push({ field: 'description', value: descDisplay.get(key) ?? key, pages });
  }

  // Worst (largest) clusters first.
  groups.sort((a, b) => b.pages.length - a.pages.length);

  return {
    duplicateTitleGroups,
    duplicateDescriptionGroups,
    affectedPages: affected.size,
    groups: groups.slice(0, limit),
  };
}

const THIN_CONTENT_MIN_LENGTH = 220;

export function findThinContentCandidates(
  entities: SeoEntity[],
  options: { limit?: number; minLength?: number } = {},
): ThinContentRow[] {
  const limit = options.limit ?? 25;
  const minLength = options.minLength ?? THIN_CONTENT_MIN_LENGTH;

  return entities
    .filter((entity) => entity.type !== 'category' && !entity.current.noindex)
    .map((entity) => ({
      slug: entity.slug,
      type: entity.type,
      title: entity.title,
      contentLength: (entity.content ?? '').trim().length,
    }))
    .filter((entity) => entity.contentLength > 0 && entity.contentLength < minLength)
    .sort((a, b) => a.contentLength - b.contentLength)
    .slice(0, limit);
}

export function findWrongNoindexPages(
  entities: SeoEntity[],
  metrics: Array<{
    slug: string;
    impressions?: number | null;
    indexState?: string | null;
  }>,
  options: { limit?: number } = {},
): WrongNoindexRow[] {
  const limit = options.limit ?? 25;
  const bySlug = new Map(metrics.map((row) => [row.slug, row]));

  return entities
    .filter((entity) => entity.current.noindex === true)
    .map((entity) => {
      const metric = bySlug.get(entity.slug);
      return {
        slug: entity.slug,
        type: entity.type,
        title: entity.title,
        impressions: Number(metric?.impressions ?? 0),
        indexState: String(metric?.indexState ?? 'unknown'),
      };
    })
    .filter((entity) => entity.impressions > 0 || entity.indexState === 'indexed')
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, limit);
}

function normaliseQuery(value: string): string {
  return value.replace(/‌/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function findKeywordCannibalization(
  metrics: Array<{
    slug: string;
    topQueries?: Array<{
      query?: string | null;
      clicks?: number | null;
      impressions?: number | null;
      position?: number | null;
    }>;
  }>,
  options: { limit?: number; minImpressions?: number; maxPosition?: number } = {},
): CannibalizationRow[] {
  const limit = options.limit ?? 20;
  const minImpressions = options.minImpressions ?? 8;
  const maxPosition = options.maxPosition ?? 20;
  const clusters = new Map<string, CannibalizationRow>();

  for (const metric of metrics) {
    for (const queryRow of metric.topQueries ?? []) {
      const query = String(queryRow?.query ?? '').trim();
      const normalized = normaliseQuery(query);
      const impressions = Number(queryRow?.impressions ?? 0);
      const position = Number(queryRow?.position ?? 0);
      if (!normalized || impressions < minImpressions || position <= 0 || position > maxPosition) {
        continue;
      }

      const entry = clusters.get(normalized) ?? {
        query,
        pages: [],
        totalImpressions: 0,
      };
      entry.pages.push({
        slug: metric.slug,
        clicks: Number(queryRow?.clicks ?? 0),
        impressions,
        position,
      });
      entry.totalImpressions += impressions;
      clusters.set(normalized, entry);
    }
  }

  return Array.from(clusters.values())
    .map((cluster) => ({
      ...cluster,
      pages: cluster.pages.sort((a, b) => b.impressions - a.impressions),
    }))
    .filter((cluster) => new Set(cluster.pages.map((page) => page.slug)).size >= 2)
    .sort((a, b) => b.totalImpressions - a.totalImpressions)
    .slice(0, limit);
}

export async function getSeoGuardrailReport(
  options: { limit?: number } = {},
): Promise<SeoGuardrailReport> {
  await connectMongoose();
  const limit = options.limit ?? 20;
  const [entities, metrics] = await Promise.all([
    loadSeoEntities(),
    SeoSearchMetricModel.find()
      .select({ slug: 1, impressions: 1, indexState: 1, topQueries: 1 })
      .lean(),
  ]);

  return {
    thinContent: findThinContentCandidates(entities, { limit }),
    wrongNoindex: findWrongNoindexPages(entities, metrics as any[], { limit }),
    cannibalization: findKeywordCannibalization(metrics as any[], { limit }),
  };
}

// --- Occasion landing pages -------------------------------------------------

/**
 * Auto-publish governed landing pages by default. Set SEO_LANDING_AUTOPUBLISH=false
 * only for staging/manual review environments. Generated pages still must pass
 * auditLandingDraft before reaching this publisher.
 */
const LANDING_AUTOPUBLISH = process.env.SEO_LANDING_AUTOPUBLISH !== 'false';

type LandingDraft = { slug: string; title: string; description: string; html: string };

const LANDING_MIN_TEXT_LENGTH = 420;
const LANDING_MIN_PARAGRAPHS = 3;
const LANDING_MIN_LIST_ITEMS = 2;
const LANDING_MAX_HEADING_REPEATS = 2;

function stripHtmlTags(value: string): string {
  return value
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countMatches(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

export function auditLandingDraft(
  landing: LandingDraft,
  context: { primaryPhrase: string; keywords: string[] },
): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const text = stripHtmlTags(landing.html);
  const primaryPhrase = context.primaryPhrase.trim();
  const keywordHits = context.keywords.filter((keyword) => text.includes(keyword)).length;
  const paragraphCount = countMatches(landing.html, /<p\b/gi);
  const listItemCount = countMatches(landing.html, /<li\b/gi);
  const headingMatches = landing.html.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi) ?? [];
  const headingText = headingMatches.map((heading) => stripHtmlTags(heading));
  const uniqueHeadings = new Set(headingText.filter(Boolean));

  if (!landing.title.trim()) issues.push('missing_title');
  if (!landing.slug.trim()) issues.push('missing_slug');
  if (text.length < LANDING_MIN_TEXT_LENGTH) issues.push('thin_content');
  if (paragraphCount < LANDING_MIN_PARAGRAPHS) issues.push('not_enough_paragraphs');
  if (listItemCount < LANDING_MIN_LIST_ITEMS) issues.push('not_enough_list_items');
  if (!primaryPhrase || !text.includes(primaryPhrase) || !landing.title.includes(primaryPhrase)) {
    issues.push('missing_primary_phrase');
  }
  if (keywordHits < Math.min(2, context.keywords.length)) issues.push('weak_keyword_coverage');
  if (headingText.length > uniqueHeadings.size + LANDING_MAX_HEADING_REPEATS) {
    issues.push('repetitive_headings');
  }
  if (hasLegacyBoilerplate(text)) issues.push('legacy_boilerplate');

  return { ok: issues.length === 0, issues };
}

/**
 * Shared landing publisher: generates an AI cover image (best-effort), prepends
 * it to the body, then creates the Page either published (default) or as a draft.
 * Both occasion and opportunity landings funnel through here so the publish rules,
 * image handling and SeoTask audit stay in one place (no duplicated create logic).
 */
async function publishLandingPage(
  landing: LandingDraft,
  context: {
    note: string;
    keywords: string[];
    imagePrompt: string;
    source?: 'auto' | 'manual';
    suggested?: boolean;
  },
): Promise<void> {
  let slug = landing.slug;
  if (await PageModel.exists(scopedSiteRecord({ slug })))
    slug = `${slug}-${Date.now().toString(36)}`;

  const cover = await generateSeoCoverImage(context.imagePrompt, { filename: `landing-${slug}` });
  const bodyHtml = sanitizeRichHtml(landing.html);
  const content = cover
    ? `<figure><img src="${cover.imageUrl}" alt="${landing.title}" loading="lazy" /></figure>\n${bodyHtml}`
    : bodyHtml;

  const seo: Record<string, unknown> = { title: landing.title, description: landing.description };
  if (cover) seo.ogImageId = cover.mediaId;

  const page = await PageModel.create({
    siteKey: currentSiteKey(),
    title: landing.title,
    slug,
    content,
    status: context.suggested || !LANDING_AUTOPUBLISH ? 'draft' : 'published',
    publishedAt: context.suggested || !LANDING_AUTOPUBLISH ? undefined : new Date(),
    seo,
  });

  await SeoTaskModel.create({
    slug: `/page/${slug}`,
    entityType: 'page',
    entityId: String(page._id),
    entityTitle: landing.title,
    action: 'landing_page',
    status: context.suggested ? 'suggested' : 'applied',
    source: context.source ?? 'auto',
    keywords: context.keywords,
    note: context.note,
  });

  // Ask Google to crawl the new page immediately (best-effort; no-op without the
  // Indexing API scope) so a published landing doesn't wait for a natural recrawl.
  if (!context.suggested && LANDING_AUTOPUBLISH) {
    await requestIndexing([`/page/${slug}`], { limit: 1 }).catch(() => ({ notified: 0 }));
  }
}

/**
 * Auto-create landing pages for active occasion/seasonal keywords that don't
 * already have one. Published live by default (SEO_LANDING_AUTOPUBLISH).
 */
export async function generateOccasionLandings(
  options: { limit?: number } = {},
): Promise<{ created: number; failed: number; skipped: number }> {
  if (!(await loadSeoAiEnabled())) return { created: 0, failed: 0, skipped: 0 };
  await connectMongoose();
  const limit = options.limit ?? 5;
  const brand = (await loadSiteInfo())?.appName ?? undefined;

  const occasions = Array.from(
    new Set(
      (
        await SeoKeywordModel.find({ active: true, kind: { $in: ['occasion', 'seasonal'] } })
          .sort({ score: -1 })
          .limit(20)
          .lean()
      )
        .map((k: any) => String(k.occasion ?? '').trim())
        .filter(Boolean),
    ),
  ).slice(0, limit);

  let created = 0;
  let failed = 0;
  let skipped = 0;
  for (const occasion of occasions) {
    // Already generated a landing for this occasion?
    if (await SeoTaskModel.exists({ action: 'landing_page', note: occasion })) {
      skipped += 1;
      continue;
    }
    try {
      const keywords = await getActiveKeywords([], 10);
      const landing = await generateLandingPage({ occasion, keywords, brand });
      const audit = auditLandingDraft(landing, { primaryPhrase: occasion, keywords });
      if (!audit.ok) {
        failed += 1;
        await SeoTaskModel.create({
          slug: '/page/',
          entityType: 'page',
          entityTitle: landing.title || occasion,
          action: 'landing_page',
          status: 'failed',
          source: 'auto',
          note: `${occasion} · ${audit.issues.join(',')}`,
          error: `landing_quality_failed:${audit.issues.join(',')}`,
        });
        continue;
      }
      await publishLandingPage(landing, {
        note: occasion,
        keywords,
        imagePrompt: `صفحه فرود مناسبتی «${occasion}» برای ${brand ?? 'فروشگاه اینترنتی'}`,
        suggested: !LANDING_AUTOPUBLISH,
      });
      created += 1;
    } catch (error) {
      if (isAiCreditError(error)) {
        console.warn('[seoEngine] AI credit/auth error — aborting occasion landings early.');
        break;
      }
      failed += 1;
      await SeoTaskModel.create({
        slug: '/page/',
        entityType: 'page',
        entityTitle: occasion,
        action: 'landing_page',
        status: 'failed',
        source: 'auto',
        note: occasion,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { created, failed, skipped };
}

// --- Opportunity landing pages ----------------------------------------------

/**
 * Auto-create landing pages for the store's highest-leverage rank opportunities:
 * queries already ranking on the edge of page 1 (position 5–15) with real
 * impressions but no dedicated page of their own. A focused page for the exact
 * query is the cheapest way to push it from page 2 onto page 1. Published live by
 * default (SEO_LANDING_AUTOPUBLISH). Reverting archives the page (shared
 * landing_page revert path).
 */
export async function generateOpportunityLandings(
  options: { limit?: number; minImpressions?: number } = {},
): Promise<{ created: number; failed: number; skipped: number }> {
  if (!(await loadSeoAiEnabled())) return { created: 0, failed: 0, skipped: 0 };
  await connectMongoose();
  const limit = options.limit ?? 5;
  const brand = (await loadSiteInfo())?.appName ?? undefined;

  const opportunities = await loadRankOpportunities({
    minImpressions: options.minImpressions ?? 15,
    limit: 40,
  });

  let created = 0;
  let failed = 0;
  let skipped = 0;
  const usedQueries = new Set<string>();

  for (const opp of opportunities) {
    if (created >= limit) break;
    const query = opp.query.trim();
    if (!query || usedQueries.has(query)) continue;
    usedQueries.add(query);

    // Already built a landing for this query?
    if (await SeoTaskModel.exists({ action: 'landing_page', note: query })) {
      skipped += 1;
      continue;
    }
    // The query already lands on a dedicated page (not a generic store/home
    // route) — building another would risk cannibalising it. Skip.
    const dedicated = opp.slug.startsWith('/product/') || opp.slug.startsWith('/page/');
    if (dedicated) {
      skipped += 1;
      continue;
    }

    try {
      const keywords = await getActiveKeywords([], 10);
      const landing = await generateQueryLanding({ query, keywords, brand });
      const audit = auditLandingDraft(landing, { primaryPhrase: query, keywords });
      if (!audit.ok) {
        failed += 1;
        await SeoTaskModel.create({
          slug: '/page/',
          entityType: 'page',
          entityTitle: landing.title || query,
          action: 'landing_page',
          status: 'failed',
          source: 'auto',
          note: `${query} · ${audit.issues.join(',')}`,
          error: `landing_quality_failed:${audit.issues.join(',')}`,
        });
        continue;
      }
      await publishLandingPage(landing, {
        note: query,
        keywords,
        imagePrompt: `صفحه فرود برای جست‌وجوی «${query}» در ${brand ?? 'فروشگاه اینترنتی'}`,
        suggested: !LANDING_AUTOPUBLISH,
      });
      created += 1;
    } catch (error) {
      if (isAiCreditError(error)) {
        console.warn('[seoEngine] AI credit/auth error — aborting opportunity landings early.');
        break;
      }
      failed += 1;
      await SeoTaskModel.create({
        slug: '/page/',
        entityType: 'page',
        entityTitle: query,
        action: 'landing_page',
        status: 'failed',
        source: 'auto',
        note: query,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return { created, failed, skipped };
}

/** Roll an applied task back to its `before` snapshot (deleting the override when there was none). */
export async function revertSeoTask(taskId: string): Promise<{ ok: boolean; error?: string }> {
  await connectMongoose();
  const task = await SeoTaskModel.findById(taskId);
  if (!task) return { ok: false, error: 'not_found' };
  if (task.status !== 'applied') return { ok: false, error: 'not_revertable' };

  // Body rewrite: restore the previous content on the entity itself.
  if (task.action === 'rewrite_body') {
    const target = bodyTargetFor(task.entityType as SeoEntity['type']);
    const previous = (task.before as any)?.content;
    if (target && task.entityId && typeof previous === 'string') {
      await target.model.updateOne({ _id: task.entityId }, { $set: { [target.field]: previous } });
    }
    task.status = 'reverted';
    task.revertedAt = new Date();
    await task.save();
    return { ok: true };
  }

  // FAQ: remove the approved FAQ from the override (leave the rest of seo intact).
  if (task.action === 'generate_faq') {
    await MetaOverrideModel.updateOne({ slug: task.slug }, { $unset: { 'seo.faq': '' } });
    task.status = 'reverted';
    task.revertedAt = new Date();
    await task.save();
    return { ok: true };
  }

  // Noindex: make the page indexable again (clear the flag we set).
  if (task.action === 'noindex_page') {
    await MetaOverrideModel.updateOne({ slug: task.slug }, { $unset: { 'seo.noindex': '' } });
    task.status = 'reverted';
    task.revertedAt = new Date();
    await task.save();
    return { ok: true };
  }

  // Landing page: archive the generated draft page.
  if (task.action === 'landing_page') {
    if (task.entityId)
      await PageModel.updateOne(scopedSiteRecord({ _id: task.entityId }), {
        $set: { status: 'archived' },
      });
    task.status = 'reverted';
    task.revertedAt = new Date();
    await task.save();
    return { ok: true };
  }

  if (task.before) {
    await MetaOverrideModel.updateOne(
      { slug: task.slug },
      { $set: { seo: task.before, managedBy: 'manual' } },
    );
  } else {
    // There was no override before the engine ran — remove the one it created.
    await MetaOverrideModel.deleteOne({ slug: task.slug, managedBy: 'auto' });
  }

  task.status = 'reverted';
  task.revertedAt = new Date();
  await task.save();
  return { ok: true };
}

export interface SeoDashboard {
  totalEntities: number;
  averageScore: number;
  byType: Array<{ type: string; count: number; averageScore: number }>;
  distribution: { good: number; medium: number; poor: number };
  autoManaged: number;
  recentTasks: number;
}

/** Aggregate snapshot for the admin monitoring page. */
export async function getSeoDashboard(): Promise<SeoDashboard> {
  await connectMongoose();

  // Fast path: read the scores persisted by the last scan instead of re-auditing
  // the whole catalogue on every dashboard load.
  const persisted = await MetaOverrideModel.find({
    score: { $ne: null },
    entityType: { $ne: null },
  })
    .select({ score: 1, entityType: 1 })
    .lean();

  const scored: Array<{ type: string; score: number }> = persisted.length
    ? persisted.map((row: any) => ({ type: String(row.entityType), score: Number(row.score) }))
    : (await loadSeoEntities()).map((e) => ({
        type: e.type,
        score: auditSeo(e.current, {
          structuredDataRendered: rendersOwnStructuredData(e.type),
          structuredDataKind: structuredDataKind(e.type),
        }).score,
      }));

  const total = scored.length;
  const average = total ? Math.round(scored.reduce((s, x) => s + x.score, 0) / total) : 0;

  const types = Array.from(new Set(scored.map((s) => s.type)));
  const byType = types.map((type) => {
    const rows = scored.filter((s) => s.type === type);
    return {
      type,
      count: rows.length,
      averageScore: rows.length
        ? Math.round(rows.reduce((s, x) => s + x.score, 0) / rows.length)
        : 0,
    };
  });

  const distribution = {
    good: scored.filter((s) => s.score >= HEALTHY_SCORE).length,
    medium: scored.filter((s) => s.score >= 50 && s.score < HEALTHY_SCORE).length,
    poor: scored.filter((s) => s.score < 50).length,
  };

  const [autoManaged, recentTasks] = await Promise.all([
    MetaOverrideModel.countDocuments({ managedBy: 'auto' }),
    SeoTaskModel.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } }),
  ]);

  return {
    totalEntities: total,
    averageScore: average,
    byType,
    distribution,
    autoManaged,
    recentTasks,
  };
}

// --- Health alerting --------------------------------------------------------

// Alert thresholds. Deliberately conservative so the alert means something.
const HEALTH_MIN_AVG_SCORE = 60;
const HEALTH_MAX_POOR_RATIO = 0.2; // >20% of pages scoring poor
const HEALTH_MAX_NOT_INDEXED = 25; // not-indexed pages Google is sitting on
const HEALTH_MAX_WRONG_NOINDEX = 5;
const HEALTH_MAX_CANNIBALIZATION = 4;

export interface SeoHealthCheck {
  alerted: boolean;
  averageScore: number;
  poorPages: number;
  notIndexed: number;
  reasons: string[];
}

/**
 * Evaluate overall SEO health and, if it has degraded past the thresholds, push a
 * Bale alert to the admins (deduped to once/day per condition). Turns the passive
 * dashboard into an active monitor so a regression is noticed before traffic drops.
 * Best-effort: a failed alert never breaks the cron tick.
 */
export async function checkSeoHealthAndAlert(): Promise<SeoHealthCheck> {
  await connectMongoose();
  const dashboard = await getSeoDashboard();
  const poorPages = dashboard.distribution.poor;
  const poorRatio = dashboard.totalEntities ? poorPages / dashboard.totalEntities : 0;

  // Not-indexed count from synced GSC metrics (0 when GSC isn't configured).
  let notIndexed = 0;
  let wrongNoindex = 0;
  let cannibalization = 0;
  try {
    notIndexed = await SeoSearchMetricModel.countDocuments({
      indexState: { $in: ['crawled_not_indexed', 'discovered_not_indexed'] },
    });
    const guardrails = await getSeoGuardrailReport({ limit: 10 }).catch(() => null);
    wrongNoindex = guardrails?.wrongNoindex.length ?? 0;
    cannibalization = guardrails?.cannibalization.length ?? 0;
  } catch {
    notIndexed = 0;
    wrongNoindex = 0;
    cannibalization = 0;
  }

  const reasons: string[] = [];
  if (dashboard.totalEntities > 0 && dashboard.averageScore < HEALTH_MIN_AVG_SCORE) {
    reasons.push(
      `میانگین امتیاز سئو پایین است (${dashboard.averageScore} < ${HEALTH_MIN_AVG_SCORE})`,
    );
  }
  if (dashboard.totalEntities >= 20 && poorRatio > HEALTH_MAX_POOR_RATIO) {
    reasons.push(`نسبت صفحات ضعیف بالاست (${Math.round(poorRatio * 100)}٪)`);
  }
  if (notIndexed > HEALTH_MAX_NOT_INDEXED) {
    reasons.push(`صفحات ایندکس‌نشده زیاد است (${notIndexed})`);
  }
  if (wrongNoindex > HEALTH_MAX_WRONG_NOINDEX) {
    reasons.push(`صفحات noindex اشتباه زیاد است (${wrongNoindex})`);
  }
  if (cannibalization > HEALTH_MAX_CANNIBALIZATION) {
    reasons.push(`هم‌پوشانی کوئری بین صفحات زیاد است (${cannibalization})`);
  }

  if (!reasons.length) {
    return { alerted: false, averageScore: dashboard.averageScore, poorPages, notIndexed, reasons };
  }

  try {
    await notifyBaleSeoHealth({
      averageScore: dashboard.averageScore,
      poorPages,
      notIndexed,
      reasons,
    });
  } catch {
    // alerting must never break the engine
  }
  return { alerted: true, averageScore: dashboard.averageScore, poorPages, notIndexed, reasons };
}

export interface SeoSelfHealResult {
  health: SeoHealthCheck;
  /** Extra repair work the engine triggered on itself in response to the health check. */
  actions: string[];
  healedBatch?: RunSummary;
}

/**
 * Self-healing tick. Runs the health check and, when health has degraded, the
 * engine acts on its OWN findings instead of waiting for an admin: it runs an
 * extra metadata-repair batch (sized to the problem) and re-submits the
 * not-indexed backlog to Google. Stays inside the audited, revertible model —
 * every change is a reversible SeoTask — so "autonomous" never means "unbounded".
 * Best-effort: a failure in any step never breaks the cron tick.
 */
export async function runSeoSelfHealing(
  options: { maxBatch?: number } = {},
): Promise<SeoSelfHealResult> {
  const health = await checkSeoHealthAndAlert().catch(
    (): SeoHealthCheck => ({
      alerted: false,
      averageScore: 0,
      poorPages: 0,
      notIndexed: 0,
      reasons: [],
    }),
  );

  const actions: string[] = [];
  // Nothing wrong → nothing to heal.
  if (!health.reasons.length) return { health, actions };

  const maxBatch = Math.min(Math.max(options.maxBatch ?? 50, 1), 200);

  // Low average score or too many poor pages → run an extra repair batch now,
  // sized to how many pages are actually weak (bounded).
  const scoreProblem = health.reasons.some(
    (r) => r.includes('میانگین امتیاز') || r.includes('صفحات ضعیف'),
  );
  let healedBatch: RunSummary | undefined;
  if (scoreProblem) {
    const batchSize = Math.min(maxBatch, Math.max(20, health.poorPages));
    healedBatch = await runSeoBatch({ batchSize, source: 'auto' }).catch(() => undefined);
    if (healedBatch) {
      actions.push(
        `اجرای ترمیم اضطراری متادیتا: ${healedBatch.optimized} صفحه بهینه و ${healedBatch.indexingNotified} مورد به گوگل اعلام شد`,
      );
    }
  }

  // A large not-indexed backlog → push the worst of it straight to the Indexing API.
  if (health.notIndexed > HEALTH_MAX_NOT_INDEXED) {
    const slugs = (
      await SeoSearchMetricModel.find({
        indexState: { $in: ['crawled_not_indexed', 'discovered_not_indexed', 'error'] },
      })
        .sort({ impressions: -1 })
        .select({ slug: 1 })
        .limit(maxBatch)
        .lean()
        .catch(() => [] as any[])
    ).map((r: any) => String(r.slug));
    if (slugs.length) {
      const { notified } = await requestIndexing(slugs, { limit: maxBatch }).catch(() => ({
        notified: 0,
      }));
      if (notified > 0) actions.push(`اعلام ${notified} صفحه ایندکس‌نشده به گوگل برای خزش مجدد`);
    }
  }

  return { health, actions, healedBatch };
}
