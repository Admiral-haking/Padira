/**
 * Deterministic SEO scoring — no AI. Given the effective title/description/JSON-LD
 * for a route, it returns a 0..100 score and a list of human-readable issues. The
 * engine uses the score to pick the weakest pages to optimise and to record the
 * before/after impact of each change.
 */
export type SeoEntityType = 'product' | 'category' | 'page' | 'blog';

export interface SeoEntity {
  type: SeoEntityType;
  id: string;
  /** MetaOverride key, e.g. "/product/foo". */
  slug: string;
  /** Source title of the entity (product name, post title…). */
  title: string;
  /** Plain-text body/description used as context for the LLM. */
  content?: string;
  /** Free-form category labels for keyword relevance. */
  categories?: string[];
  /** Currently effective SEO, after merging entity + override. */
  current: SeoSnapshot;
}

export interface SeoSnapshot {
  title?: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
  jsonLd?: unknown;
  faq?: Array<{ question: string; answer: string }>;
}

export interface AuditResult {
  score: number;
  issues: string[];
}

export type StructuredDataKind = 'product' | 'blog' | 'generic';

// Google typically renders ~50–60 chars of title and ~150–160 of description.
export const TITLE_MIN = 30;
export const TITLE_MAX = 60;
export const DESC_MIN = 70;
export const DESC_MAX = 160;

export function auditSeo(
  snapshot: SeoSnapshot,
  options: { structuredDataRendered?: boolean; structuredDataKind?: StructuredDataKind } = {},
): AuditResult {
  const issues: string[] = [];
  let score = 0;

  const title = (snapshot.title ?? '').trim();
  if (!title) {
    issues.push('عنوان سئو وجود ندارد');
  } else {
    score += 25;
    if (title.length < TITLE_MIN) {
      issues.push(`عنوان کوتاه است (${title.length} کاراکتر، حداقل ${TITLE_MIN})`);
    } else if (title.length > TITLE_MAX) {
      issues.push(`عنوان بلند است (${title.length} کاراکتر، حداکثر ${TITLE_MAX})`);
    } else {
      score += 10;
    }
  }

  const description = (snapshot.description ?? '').trim();
  if (!description) {
    issues.push('توضیحات متا وجود ندارد');
  } else {
    score += 25;
    if (description.length < DESC_MIN) {
      issues.push(`توضیحات کوتاه است (${description.length} کاراکتر، حداقل ${DESC_MIN})`);
    } else if (description.length > DESC_MAX) {
      issues.push(`توضیحات بلند است (${description.length} کاراکتر، حداکثر ${DESC_MAX})`);
    } else {
      score += 10;
    }
  }

  const structuredDataQuality = assessStructuredData(snapshot.jsonLd, options);
  if (structuredDataQuality.ok) {
    score += 20;
  } else {
    issues.push(structuredDataQuality.issue);
  }

  // Canonical URL prevents duplicate-content dilution. Worth a small share of the
  // score; its absence alone never drops a fully-optimised page below healthy.
  if ((snapshot.canonical ?? '').trim()) {
    score += 10;
  } else {
    issues.push('آدرس canonical تنظیم نشده است');
  }

  return { score: Math.min(100, score), issues };
}

function hasField(value: unknown, field: string): boolean {
  return Boolean(value && typeof value === 'object' && field in value);
}

function getGraphNodes(value: unknown): unknown[] {
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  if (Array.isArray(record['@graph'])) return record['@graph'];
  return [value];
}

function hasSchemaType(node: unknown, type: string): boolean {
  if (!node || typeof node !== 'object') return false;
  const rawType = (node as Record<string, unknown>)['@type'];
  return Array.isArray(rawType) ? rawType.includes(type) : rawType === type;
}

function assessStructuredData(
  jsonLd: unknown,
  options: { structuredDataRendered?: boolean; structuredDataKind?: StructuredDataKind },
): { ok: true } | { ok: false; issue: string } {
  const nodes = getGraphNodes(jsonLd);
  if (!options.structuredDataRendered && nodes.length === 0) {
    return { ok: false, issue: 'داده ساختاریافته (JSON-LD) وجود ندارد' };
  }

  if (options.structuredDataKind === 'product') {
    const product = nodes.find((node) => hasSchemaType(node, 'Product'));
    if (!product && !options.structuredDataRendered) {
      return { ok: false, issue: 'اسکیمای Product وجود ندارد' };
    }
    if (product && (!hasField(product, 'offers') || !hasField(product, 'image'))) {
      return { ok: false, issue: 'اسکیمای Product فیلدهای ضروری offers/image را ندارد' };
    }
  }

  if (options.structuredDataKind === 'blog') {
    const post = nodes.find((node) => hasSchemaType(node, 'BlogPosting'));
    if (!post && !options.structuredDataRendered) {
      return { ok: false, issue: 'اسکیمای BlogPosting وجود ندارد' };
    }
    if (post && (!hasField(post, 'author') || !hasField(post, 'publisher'))) {
      return { ok: false, issue: 'اسکیمای BlogPosting نویسنده یا ناشر ندارد' };
    }
  }

  return { ok: true };
}
