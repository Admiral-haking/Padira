import { Types, type PipelineStage } from 'mongoose';
import ProductModel, { type ProductDocument } from '@/models/catalog/Product';
import CategoryModel, { type CategoryDocument } from '@/models/catalog/Category';
import { BlogPostModel, type BlogPostDocument } from '@/models/content/BlogPost';
import { PageModel, type PageDocument } from '@/models/content/Page';
import SearchDocumentModel, {
  type SearchDocumentSchema,
  type SearchEntityType,
} from '@/models/search/SearchDocument';
import { SearchQueryMetricModel } from '@/models/search/SearchQueryMetric';
import { effectiveUnitPrice } from '@/services/catalog/productService';
import {
  currentSiteKey,
  scopedSiteRecord,
  SITE_KEYS,
  siteVisibilityFilter,
} from '@/services/settings/siteScope';
import { resolveSitePrice } from '@/services/catalog/sitePricing';
import { normalizeSearchText, escapeRegExp } from '@/utils/text';
import type {
  SearchSuggestion,
  SearchSuggestResults,
} from '@/services/search/search-suggestion-types';

export type {
  SearchSuggestion,
  SearchSuggestionKind,
  SearchSuggestResults,
} from '@/services/search/search-suggestion-types';

const PUBLIC_STATUSES = new Set(['active', 'published']);
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;
// Cap deep pagination: an uncapped skip (e.g. skip=10_000_000) forces Mongo to
// walk that many index entries per query — a cheap lever for DB pressure. 5000
// (≈100 pages at MAX_LIMIT) is well beyond any real user's reach.
const MAX_SKIP = 5_000;
const DEFAULT_SUGGEST_LIMIT = 8;
const MAX_SUGGEST_LIMIT = 12;

let searchIndexReadyPromise: Promise<void> | null = null;

export type SearchScope = 'all' | SearchEntityType;

export type SearchResultItem = {
  id: string;
  entityType: SearchEntityType;
  title: string;
  excerpt?: string;
  url: string;
  imageUrl?: string;
  score: number;
  publishedAt?: string;
  /** Product results only — already resolved to the current storefront. */
  price?: number;
  discountPercent?: number;
  inStock?: boolean;
};

export type SearchResults = {
  query: string;
  total: number;
  items: SearchResultItem[];
  facets: Record<SearchEntityType, number>;
  fallback?: {
    used: boolean;
    strategy?: 'synonym' | 'token-drop';
    suggestedQuery?: string;
  };
};

const SEARCH_SYNONYMS: Record<string, string[]> = {
  کاکائو: ['پودر کاکائو', 'cocoa'],
  'پودر کاکائو': ['کاکائو', 'cocoa'],
  قالب: ['قالب کیک', 'قالب شیرینی'],
  ماسوره: ['سری ماسوره', 'ابزار تزئین'],
  وردنه: ['غلتک خمیر', 'ابزار خمیر'],
  آرد: ['آرد قنادی', 'مواد اولیه'],
  رنگ: ['رنگ خوراکی', 'رنگ قنادی'],
};

type SearchIndexPayload = {
  entityType: SearchEntityType;
  entityId: Types.ObjectId | string;
  title: string;
  excerpt?: string;
  body?: string;
  url: string;
  imageUrl?: string;
  keywords?: string[];
  status: string;
  publishedAt?: Date;
  sourceUpdatedAt?: Date;
  weight?: number;
  /** Site keys this entity is visible on; absent = every site. */
  sites?: string[];
  price?: number;
  discountPercent?: number;
  /** Cheapest price per site key; one index serves both storefronts. */
  sitePrices?: Record<string, number>;
  siteDiscountPercent?: Record<string, number>;
  inStock?: boolean;
};

export type SearchSortOption = 'relevance' | 'cheapest' | 'expensive' | 'discount' | 'newest';

export const SEARCH_SORT_OPTIONS: readonly SearchSortOption[] = [
  'relevance',
  'cheapest',
  'expensive',
  'discount',
  'newest',
];

function toObjectId(value: Types.ObjectId | string): Types.ObjectId {
  return value instanceof Types.ObjectId ? value : new Types.ObjectId(value);
}

function compactText(value: unknown): string {
  return String(value ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function trimExcerpt(value: unknown, max = 180): string | undefined {
  const text = compactText(value);
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text;
}

function optionalString(value: string | null | undefined): string | undefined {
  return value ?? undefined;
}

function optionalDate(value: Date | null | undefined): Date | undefined {
  return value ?? undefined;
}

async function ensureSearchIndexes(): Promise<void> {
  // In production `autoIndex` is disabled, so the text index only exists if it is
  // built explicitly here. `syncIndexes()` also drops/recreates indexes whose
  // spec changed (MongoDB allows only one text index per collection). If it
  // fails, clear the cached promise so the next call retries instead of being
  // permanently poisoned by a rejected promise.
  searchIndexReadyPromise ??= SearchDocumentModel.syncIndexes()
    .then(() => undefined)
    .catch((error) => {
      searchIndexReadyPromise = null;
      throw error;
    });
  await searchIndexReadyPromise;
}

function mediaPath(value: unknown): string | undefined {
  const id =
    value instanceof Types.ObjectId ? value.toString() : typeof value === 'string' ? value : '';
  return Types.ObjectId.isValid(id) ? `/api/media/${id}` : undefined;
}

function validIndexedImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const match = value.match(/^\/api\/media\/([0-9a-fA-F]{24})(?:[/?#].*)?$/);
  return match ? value : undefined;
}

function buildSearchableText(payload: SearchIndexPayload): string {
  return [
    payload.title,
    payload.excerpt,
    payload.body,
    ...(payload.keywords ?? []),
    payload.url.replace(/[/-]/g, ' '),
  ]
    .map((part) => normalizeSearchText(compactText(part)))
    .filter(Boolean)
    .join(' ');
}

export async function upsertSearchDocument(payload: SearchIndexPayload): Promise<void> {
  const searchableText = buildSearchableText(payload);
  if (!searchableText || !payload.title.trim()) {
    await removeSearchDocument(payload.entityType, payload.entityId);
    return;
  }

  await SearchDocumentModel.updateOne(
    { entityType: payload.entityType, entityId: toObjectId(payload.entityId) },
    {
      $set: {
        entityType: payload.entityType,
        entityId: toObjectId(payload.entityId),
        title: payload.title.trim(),
        excerpt: trimExcerpt(payload.excerpt),
        body: compactText(payload.body),
        url: payload.url,
        imageUrl: payload.imageUrl,
        keywords: (payload.keywords ?? []).map((item) => compactText(item)).filter(Boolean),
        searchableText,
        status: payload.status,
        publishedAt: payload.publishedAt,
        sourceUpdatedAt: payload.sourceUpdatedAt,
        weight: payload.weight ?? 1,
        sites: payload.sites && payload.sites.length ? payload.sites : undefined,
        price: payload.price ?? null,
        discountPercent: payload.discountPercent ?? null,
        sitePrices: payload.sitePrices ?? null,
        siteDiscountPercent: payload.siteDiscountPercent ?? null,
        inStock: payload.inStock ?? null,
      },
    },
    { upsert: true },
  );
}

export async function removeSearchDocument(
  entityType: SearchEntityType,
  entityId: Types.ObjectId | string,
): Promise<void> {
  if (!Types.ObjectId.isValid(String(entityId))) return;
  await SearchDocumentModel.deleteOne({ entityType, entityId: toObjectId(entityId) });
}

function firstProductImage(product: Pick<ProductDocument, 'variants'>): string | undefined {
  for (const variant of product.variants ?? []) {
    const imageUrl = mediaPath(variant.mediaIds?.[0]);
    if (imageUrl) return imageUrl;
  }
  return undefined;
}

/** Cheapest in-effect price across active variants, plus its discount percent. */
function cheapestForSite(
  product: Pick<ProductDocument, 'variants'>,
  now: Date,
  siteKey: string,
): { price?: number; discountPercent?: number } {
  let price: number | undefined;
  let discountPercent: number | undefined;

  for (const variant of product.variants ?? []) {
    if (!variant?.active) continue;
    const base = Number(resolveSitePrice(variant, siteKey).amount ?? Number.NaN);
    if (!Number.isFinite(base)) continue;
    const finalPrice = effectiveUnitPrice(variant, now, siteKey);
    if (price === undefined || finalPrice < price) {
      price = finalPrice;
      discountPercent =
        base > 0 && finalPrice < base ? Math.round(((base - finalPrice) / base) * 100) : undefined;
    }
  }

  return { price, discountPercent };
}

/**
 * Commerce fields so the search page can sort by price/discount without joining
 * back to the products collection.
 *
 * ONE index serves both storefronts, and this runs in a single process (پادیرا's
 * worker owns indexing for the shared database) — so it must compute every site's
 * numbers, not just the one this process happens to serve. `price`/`discountPercent`
 * keep the current site's values so existing readers stay correct; the maps carry
 * all sites for site-aware sorting.
 */
function productCommerceFields(product: Pick<ProductDocument, 'variants'>): {
  price?: number;
  discountPercent?: number;
  sitePrices?: Record<string, number>;
  siteDiscountPercent?: Record<string, number>;
  inStock: boolean;
} {
  const now = new Date();
  const sitePrices: Record<string, number> = {};
  const siteDiscountPercent: Record<string, number> = {};
  let stock = 0;

  for (const variant of product.variants ?? []) {
    if (!variant?.active) continue;
    stock += Number(variant.inventory?.quantity ?? 0) || 0;
  }

  for (const siteKey of Object.values(SITE_KEYS)) {
    const { price, discountPercent } = cheapestForSite(product, now, siteKey);
    if (price !== undefined) sitePrices[siteKey] = price;
    if (discountPercent !== undefined) siteDiscountPercent[siteKey] = discountPercent;
  }

  const current = cheapestForSite(product, now, currentSiteKey());

  return {
    price: current.price,
    discountPercent: current.discountPercent,
    sitePrices: Object.keys(sitePrices).length ? sitePrices : undefined,
    siteDiscountPercent: Object.keys(siteDiscountPercent).length ? siteDiscountPercent : undefined,
    inStock: stock > 0,
  };
}

export async function indexProduct(product: ProductDocument): Promise<void> {
  if (product.status !== 'active') {
    await removeSearchDocument('product', product._id);
    return;
  }

  await upsertSearchDocument({
    entityType: 'product',
    entityId: product._id,
    title: product.title,
    excerpt: product.seoDescription || product.description,
    body: [product.searchableText, product.description, product.brand].filter(Boolean).join(' '),
    url: `/product/${product.slug}`,
    imageUrl: firstProductImage(product),
    keywords: [product.brand, product.slug].filter((value): value is string => Boolean(value)),
    status: product.status,
    sourceUpdatedAt: product.updatedAt,
    weight: 4,
    sites: Array.isArray(product.sites) ? product.sites : undefined,
    ...productCommerceFields(product),
  });
}

export async function indexBlogPost(post: BlogPostDocument): Promise<void> {
  if (post.status !== 'published') {
    await removeSearchDocument('blogPost', post._id);
    return;
  }

  await upsertSearchDocument({
    entityType: 'blogPost',
    entityId: post._id,
    title: post.title,
    excerpt: optionalString(post.excerpt || post.seo?.description),
    body: post.content,
    url: `/blog/${post.slug}`,
    imageUrl: mediaPath(post.coverImageId),
    keywords: [post.slug, ...(post.tags ?? [])],
    status: post.status,
    publishedAt: optionalDate(post.publishedAt),
    sourceUpdatedAt: optionalDate(post.updatedAt),
    weight: 2,
  });
}

export async function indexPage(page: PageDocument): Promise<void> {
  if (page.status !== 'published') {
    await removeSearchDocument('page', page._id);
    return;
  }

  await upsertSearchDocument({
    entityType: 'page',
    entityId: page._id,
    title: page.title,
    excerpt: optionalString(page.seo?.description),
    body: page.content,
    url: page.slug === 'home' ? '/' : `/${page.slug}`,
    keywords: [page.slug, page.seo?.title].filter((value): value is string => Boolean(value)),
    status: page.status,
    publishedAt: optionalDate(page.publishedAt),
    sourceUpdatedAt: optionalDate(page.updatedAt),
    weight: 1.5,
  });
}

export async function indexCategory(category: CategoryDocument): Promise<void> {
  await upsertSearchDocument({
    entityType: 'category',
    entityId: category._id,
    title: category.name,
    body: [category.path, category.slug].filter(Boolean).join(' '),
    url: `/store/${category.path}`,
    keywords: [category.slug, category.path].filter((value): value is string => Boolean(value)),
    status: category.isActive ? 'active' : 'archived',
    sourceUpdatedAt: category.updatedAt,
    weight: 3,
    sites: Array.isArray(category.sites) ? category.sites : undefined,
  });
}

export async function removeCategoryFromIndex(id: Types.ObjectId | string): Promise<void> {
  await removeSearchDocument('category', id);
}

function scopeMatch(scope: SearchScope): Record<string, unknown> {
  return scope === 'all' ? {} : { entityType: scope };
}

function buildQueryMatch(query: string, scope: SearchScope): Record<string, unknown> {
  const normalized = normalizeSearchText(query);
  const base = {
    ...scopeMatch(scope),
    status: { $in: Array.from(PUBLIC_STATUSES) },
    // Restrict to entities visible on the current site (absent sites = all sites).
    ...siteVisibilityFilter(),
  };
  if (!normalized) return base;
  return {
    ...base,
    $text: { $search: normalized },
  };
}

function buildFallbackQuery(
  query: string,
): { query: string; strategy: 'synonym' | 'token-drop' } | null {
  const tokens = query.split(/\s+/).filter(Boolean);

  for (const token of tokens) {
    const synonyms = SEARCH_SYNONYMS[token];
    if (!synonyms?.length) {
      continue;
    }
    for (const synonym of synonyms) {
      const candidate = normalizeSearchText(
        tokens.map((item) => (item === token ? synonym : item)).join(' '),
      );
      if (candidate && candidate !== query) {
        return { query: candidate, strategy: 'synonym' };
      }
    }
  }

  if (tokens.length >= 3) {
    const candidate = normalizeSearchText(tokens.slice(0, -1).join(' '));
    if (candidate && candidate !== query) {
      return { query: candidate, strategy: 'token-drop' };
    }
  }

  return null;
}

// Non-relevance sorts push documents without the sort key (non-products, or
// products indexed before the price fields existed) to the bottom instead of
// interleaving them with valid results.
function buildSearchSortStages(sort: SearchSortOption): PipelineStage[] {
  // Sort by THIS storefront's price, falling back to the base `price` for documents
  // indexed before the per-site fields existed (or re-indexed by an older deploy).
  const siteKey = currentSiteKey();
  const sitePrice = { $ifNull: [`$sitePrices.${siteKey}`, '$price'] };
  const siteDiscount = { $ifNull: [`$siteDiscountPercent.${siteKey}`, '$discountPercent'] };

  if (sort === 'cheapest' || sort === 'expensive') {
    return [
      {
        $addFields: {
          sortPrice: sitePrice,
        },
      },
      {
        $addFields: {
          priceMissing: { $cond: [{ $gt: [{ $ifNull: ['$sortPrice', 0] }, 0] }, 0, 1] },
        },
      },
      { $sort: { priceMissing: 1, sortPrice: sort === 'cheapest' ? 1 : -1, score: -1 } },
    ];
  }
  if (sort === 'discount') {
    return [
      { $addFields: { discountValue: { $ifNull: [siteDiscount, 0] } } },
      { $sort: { discountValue: -1, score: -1 } },
    ];
  }
  if (sort === 'newest') {
    return [{ $sort: { sourceUpdatedAt: -1, publishedAt: -1, score: -1 } }];
  }
  return [{ $sort: { score: -1, weight: -1, publishedAt: -1, sourceUpdatedAt: -1 } }];
}

async function runSearchAggregation(
  normalized: string,
  scope: SearchScope,
  limit: number,
  skip: number,
  sort: SearchSortOption = 'relevance',
): Promise<SearchResults> {
  const match = buildQueryMatch(normalized, scope);
  const hasQuery = normalized.length > 0;

  const scoringStages: PipelineStage[] = hasQuery
    ? [
        { $addFields: { textScore: { $meta: 'textScore' } } },
        {
          $addFields: {
            exactTitleBoost: {
              $cond: [{ $eq: ['$title', normalized] }, 20, 0],
            },
            titlePrefixBoost: {
              $cond: [{ $eq: [{ $indexOfCP: ['$searchableText', normalized] }, 0] }, 8, 0],
            },
          },
        },
        {
          $addFields: {
            score: {
              $add: [
                { $multiply: ['$textScore', 10] },
                '$exactTitleBoost',
                '$titlePrefixBoost',
                '$weight',
              ],
            },
          },
        },
      ]
    : [{ $addFields: { score: '$weight' } }];

  const [items, countRows, facetRows] = await Promise.all([
    SearchDocumentModel.aggregate<SearchDocumentSchema & { score: number }>([
      { $match: match },
      ...scoringStages,
      ...buildSearchSortStages(sort),
      { $skip: skip },
      { $limit: limit },
      {
        // Commerce fields resolved with the same `sitePrices[siteKey] ?? price`
        // rule the sort stages use, so the number a shopper reads on a result is
        // the number it was ranked by — and the one the product page charges.
        $project: {
          entityType: 1,
          title: 1,
          excerpt: 1,
          url: 1,
          imageUrl: 1,
          publishedAt: 1,
          score: 1,
          price: { $ifNull: [`$sitePrices.${currentSiteKey()}`, '$price'] },
          discountPercent: {
            $ifNull: [`$siteDiscountPercent.${currentSiteKey()}`, '$discountPercent'],
          },
          inStock: 1,
        },
      },
    ]),
    SearchDocumentModel.aggregate<{ total: number }>([{ $match: match }, { $count: 'total' }]),
    SearchDocumentModel.aggregate<{ _id: SearchEntityType; count: number }>([
      { $match: buildQueryMatch(normalized, 'all') },
      { $group: { _id: '$entityType', count: { $sum: 1 } } },
    ]),
  ]);

  const facets: Record<SearchEntityType, number> = {
    product: 0,
    blogPost: 0,
    page: 0,
    category: 0,
  };
  for (const row of facetRows) {
    facets[row._id] = row.count;
  }

  return {
    query: normalized,
    total: countRows[0]?.total ?? 0,
    facets,
    items: items.map((item) => ({
      id: item._id.toString(),
      entityType: item.entityType,
      title: item.title,
      excerpt: item.excerpt ?? undefined,
      url: item.url,
      imageUrl: validIndexedImageUrl(item.imageUrl),
      score: Number(item.score ?? 0),
      publishedAt: item.publishedAt instanceof Date ? item.publishedAt.toISOString() : undefined,
      price: typeof item.price === 'number' && item.price > 0 ? item.price : undefined,
      discountPercent:
        typeof item.discountPercent === 'number' && item.discountPercent > 0
          ? item.discountPercent
          : undefined,
      inStock: typeof item.inStock === 'boolean' ? item.inStock : undefined,
    })),
  };
}

async function logSearchMetric(input: {
  rawQuery: string;
  normalizedQuery: string;
  scope: SearchScope;
  result: SearchResults;
}): Promise<void> {
  const topEntityTypes = Object.entries(input.result.facets)
    .map(([entityType, count]) => ({ entityType: entityType as SearchEntityType, count }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  await SearchQueryMetricModel.create({
    query: input.rawQuery.trim(),
    normalizedQuery: input.normalizedQuery,
    scope: input.scope,
    resultTotal: input.result.total,
    fallbackUsed: Boolean(input.result.fallback?.used),
    fallbackStrategy: input.result.fallback?.strategy,
    suggestedQuery: input.result.fallback?.suggestedQuery,
    topEntityTypes,
  }).catch(() => undefined);
}

export async function searchSite({
  q,
  scope = 'all',
  limit = DEFAULT_LIMIT,
  skip = 0,
  sort = 'relevance',
}: {
  q: string;
  scope?: SearchScope;
  limit?: number;
  skip?: number;
  sort?: SearchSortOption;
}): Promise<SearchResults> {
  await ensureSearchIndexes();

  const normalized = normalizeSearchText(q);
  const safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);
  const safeSkip = Math.min(Math.max(skip, 0), MAX_SKIP);
  let result = await runSearchAggregation(normalized, scope, safeLimit, safeSkip, sort);

  if (normalized && result.total === 0) {
    const fallback = buildFallbackQuery(normalized);
    if (fallback) {
      const fallbackResult = await runSearchAggregation(
        fallback.query,
        scope,
        safeLimit,
        safeSkip,
        sort,
      );
      if (fallbackResult.total > 0) {
        result = {
          ...fallbackResult,
          fallback: {
            used: true,
            strategy: fallback.strategy,
            suggestedQuery: fallback.query,
          },
        };
      }
    }
  }

  await logSearchMetric({
    rawQuery: q,
    normalizedQuery: normalized,
    scope,
    result,
  });

  return result;
}

// Order entity suggestions so shoppable results surface first, matching the
// weight bias used in full search (product > category > page/blog).
const SUGGEST_ENTITY_RANK: Record<SearchEntityType, number> = {
  product: 0,
  category: 1,
  page: 2,
  blogPost: 3,
};

async function suggestEntities(prefix: string, limit: number): Promise<SearchSuggestion[]> {
  // Anchor on the normalized title/searchableText so typing a short product
  // prefix surfaces the matching baking-supplies result. `searchableText` is already normalized at index time, so we match
  // it with a normalized, escaped prefix regex (avoids needing the text index
  // for the very short queries autocomplete fires on).
  const escaped = escapeRegExp(prefix);
  const anchored = new RegExp(`(^|\\s)${escaped}`);

  const rows = await SearchDocumentModel.aggregate<
    Pick<SearchDocumentSchema, 'entityType' | 'title' | 'url' | 'imageUrl'>
  >([
    {
      $match: {
        status: { $in: Array.from(PUBLIC_STATUSES) },
        searchableText: { $regex: anchored },
      },
    },
    {
      $addFields: {
        titlePrefixBoost: {
          $cond: [{ $eq: [{ $indexOfCP: [{ $toLower: '$title' }, prefix] }, 0] }, 5, 0],
        },
      },
    },
    { $sort: { titlePrefixBoost: -1, weight: -1, publishedAt: -1 } },
    { $limit: limit * 3 },
    { $project: { entityType: 1, title: 1, url: 1, imageUrl: 1 } },
  ]);

  const seen = new Set<string>();
  const suggestions: SearchSuggestion[] = [];
  for (const row of rows) {
    const key = normalizeSearchText(row.title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    suggestions.push({
      kind: 'entity',
      text: row.title,
      url: row.url,
      entityType: row.entityType,
      imageUrl: validIndexedImageUrl(row.imageUrl),
    });
  }

  return suggestions
    .sort((a, b) => SUGGEST_ENTITY_RANK[a.entityType!] - SUGGEST_ENTITY_RANK[b.entityType!])
    .slice(0, limit);
}

async function suggestPopularQueries(
  prefix: string,
  exclude: Set<string>,
  limit: number,
): Promise<SearchSuggestion[]> {
  if (limit <= 0) return [];
  const escaped = escapeRegExp(prefix);
  const rows = await SearchQueryMetricModel.aggregate<{ _id: string; count: number }>([
    {
      $match: {
        normalizedQuery: { $regex: new RegExp(`^${escaped}`) },
        resultTotal: { $gt: 0 },
      },
    },
    { $group: { _id: '$normalizedQuery', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: limit * 4 },
  ]);

  const suggestions: SearchSuggestion[] = [];
  for (const row of rows) {
    const text = row._id?.trim();
    if (!text || text === prefix || exclude.has(text)) continue;
    suggestions.push({ kind: 'query', text });
    if (suggestions.length >= limit) break;
  }
  return suggestions;
}

export async function suggestSearch({
  q,
  limit = DEFAULT_SUGGEST_LIMIT,
}: {
  q: string;
  limit?: number;
}): Promise<SearchSuggestResults> {
  await ensureSearchIndexes();

  const normalized = normalizeSearchText(q);
  const safeLimit = Math.min(Math.max(limit, 1), MAX_SUGGEST_LIMIT);

  // Autocomplete stays quiet until there is at least one meaningful character so
  // an empty focus does not spam the index.
  if (normalized.length < 1) {
    return { query: normalized, suggestions: [] };
  }

  let entities = await suggestEntities(normalized, safeLimit);

  // Typo/variant tolerance: when the literal prefix finds nothing, retry via the
  // same synonym/token-drop chain used by full search so "گوشی" still surfaces
  // "موبایل" results in the dropdown.
  if (entities.length === 0) {
    const fallback = buildFallbackQuery(normalized);
    if (fallback) {
      entities = await suggestEntities(fallback.query, safeLimit);
    }
  }

  const exclude = new Set(entities.map((item) => normalizeSearchText(item.text)));
  const remaining = safeLimit - entities.length;
  const queries = await suggestPopularQueries(normalized, exclude, Math.min(remaining, 4));

  return { query: normalized, suggestions: [...entities, ...queries] };
}

export async function rebuildSearchIndex(): Promise<Record<SearchEntityType, number>> {
  await ensureSearchIndexes();
  await SearchDocumentModel.deleteMany({});

  const counts: Record<SearchEntityType, number> = {
    product: 0,
    blogPost: 0,
    page: 0,
    category: 0,
  };

  const [products, posts, pages, categories] = await Promise.all([
    ProductModel.find({ status: 'active' }).exec(),
    BlogPostModel.find(scopedSiteRecord({ status: 'published' })).exec(),
    PageModel.find(scopedSiteRecord({ status: 'published' })).exec(),
    CategoryModel.find({}).exec(),
  ]);

  for (const product of products) {
    await indexProduct(product);
    counts.product += 1;
  }
  for (const post of posts) {
    await indexBlogPost(post);
    counts.blogPost += 1;
  }
  for (const page of pages) {
    await indexPage(page);
    counts.page += 1;
  }
  for (const category of categories) {
    await indexCategory(category);
    counts.category += 1;
  }

  return counts;
}
