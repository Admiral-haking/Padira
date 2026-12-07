import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { getVendors } from '@/services/settings/vendorService';
import { dgkOpenApiRequest } from '@/services/digikala/open-api';
import { bslGetCategories } from '@/services/basalaam/core';
import { reserveAndAssignProductVariantCodes } from '@/services/marketplace/product-creation/codes';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import {
  buildMarketplaceCapabilitySnapshot,
  getMarketplaceCapabilities,
  type ProductCreationPlatform,
} from '@/domain/product-creation';

export const runtime = 'nodejs';

type Platform = Extract<ProductCreationPlatform, 'digikala' | 'basalaam' | 'snapp'>;
type CategoryTheme = 'no_color_no_size' | 'colored' | 'sized';
const CATEGORY_CACHE_TTL_MS = 5 * 60 * 1000;
type CategoryResult = { categories: Array<Record<string, unknown>>; stale: boolean };
const categoryCache = new Map<
  string,
  { categories: Array<Record<string, unknown>>; expiresAt: number }
>();
const categoryInflight = new Map<string, Promise<CategoryResult>>();

const platformLabels: Record<Platform, string> = {
  digikala: 'دیجی‌کالا',
  basalaam: 'باسلام',
  snapp: 'اسنپ‌شاپ',
};

function unwrap(value: any): any {
  return value?.data?.data ?? value?.data ?? value;
}

function normalizeText(value: unknown) {
  return String(value ?? '')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeCategoryTheme(value: unknown): CategoryTheme {
  return value === 'colored' || value === 'sized' ? value : 'no_color_no_size';
}

function normalizeCategories(value: any): Array<Record<string, unknown>> {
  const roots = Array.isArray(value)
    ? value
    : Array.isArray(value?.categories)
      ? value.categories
      : Array.isArray(value?.items)
        ? value.items
        : Array.isArray(value?.tree)
          ? value.tree
          : [];
  const source: Array<{ item: any; inheritedParentId: string | null }> = [];
  function flatten(items: any[], inheritedParentId: string | null = null) {
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const rawId = item.id ?? item.category_id ?? item.categoryId;
      const itemId = rawId == null || rawId === '' ? null : String(rawId);
      source.push({ item, inheritedParentId });
      const children = Array.isArray(item.children)
        ? item.children
        : Array.isArray(item.subcategories)
          ? item.subcategories
          : Array.isArray(item.items)
            ? item.items
            : [];
      if (children.length) flatten(children, itemId ?? inheritedParentId);
    }
  }
  flatten(roots);

  const normalized = source
    .map(({ item, inheritedParentId }) => {
      const id = item?.id ?? item?.category_id ?? item?.categoryId;
      if (id === undefined || id === null || id === '') return null;
      const titleFa = normalizeText(
        item?.title_fa ?? item?.titleFa ?? item?.name_fa ?? item?.title ?? item?.name,
      );
      const titleOriginal = normalizeText(item?.title_en ?? item?.titleEn ?? item?.name_en);
      const parentId =
        item?.parent_id ?? item?.parentId ?? item?.parent?.id ?? inheritedParentId ?? null;
      const explicitPath = normalizeText(
        item?.path ?? item?.breadcrumb ?? item?.full_title ?? item?.fullTitle,
      );
      return {
        id: String(id),
        titleFa: titleFa || String(id),
        titleOriginal: titleOriginal || undefined,
        path: explicitPath || titleFa || String(id),
        parentId: parentId == null ? null : String(parentId),
        hasChildren: Boolean(item?.has_children ?? item?.hasChildren ?? item?.children?.length),
      };
    })
    .filter(Boolean) as Array<Record<string, unknown>>;

  const byId = new Map(normalized.map((category) => [String(category.id), category]));
  const pathCache = new Map<string, string>();
  function fullPath(category: Record<string, unknown>, trail = new Set<string>()): string {
    const id = String(category.id);
    const cached = pathCache.get(id);
    if (cached) return cached;
    const title = normalizeText(category.titleFa) || id;
    const parentId = category.parentId == null ? '' : String(category.parentId);
    if (!parentId || trail.has(id) || !byId.has(parentId)) {
      pathCache.set(id, title);
      return title;
    }
    const nextTrail = new Set(trail);
    nextTrail.add(id);
    const parentPath = fullPath(byId.get(parentId)!, nextTrail);
    const path = `${parentPath} / ${title}`;
    pathCache.set(id, path);
    return path;
  }

  const unique = new Map<string, Record<string, unknown>>();
  for (const category of normalized) {
    category.path = fullPath(category);
    if (!unique.has(String(category.id))) unique.set(String(category.id), category);
  }
  return [...unique.values()].sort((a, b) => String(a.path).localeCompare(String(b.path), 'fa'));
}

function normalizeVendors(service: string, vendors: string[]) {
  const platform = service === 'dgk' ? 'digikala' : service === 'basalaam' ? 'basalaam' : service;
  return vendors.map((value) => ({
    value,
    labelFa: `${platformLabels[platform as Platform] ?? platform} / ${normalizeText(value)}`,
    platform,
  }));
}

function collectAttributeNodes(value: unknown, seen = new Set<unknown>()): any[] {
  if (!value || typeof value !== 'object' || seen.has(value)) return [];
  seen.add(value);
  if (Array.isArray(value)) return value.flatMap((item) => collectAttributeNodes(item, seen));
  const record = value as Record<string, unknown>;
  const direct = ['attributes', 'category_attributes', 'categoryAttributes', 'items'].flatMap(
    (key) => (Array.isArray(record[key]) ? (record[key] as unknown[]) : []),
  );
  const nested = Object.values(record).flatMap((child) => collectAttributeNodes(child, seen));
  return [...direct, ...nested];
}

function normalizeRequiredAttributes(value: unknown): Array<Record<string, unknown>> {
  const nodes = collectAttributeNodes(value);
  const unique = new Map<string, Record<string, unknown>>();
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue;
    const id = item.id ?? item.attribute_id ?? item.attributeId ?? item.code;
    if (id == null || id === '') continue;
    const required =
      item.required === true || item.is_required === true || item.isRequired === true;
    if (!required) continue;
    const normalized = {
      id: String(id),
      title: normalizeText(
        item.title_fa ?? item.titleFa ?? item.name_fa ?? item.title ?? item.name ?? id,
      ),
      titleOriginal: normalizeText(item.title_en ?? item.titleEn ?? item.name_en ?? item.name),
      required: true,
      type: item.type ?? item.attribute_type ?? item.input_type ?? 'text',
      values: Array.isArray(item.values)
        ? item.values
        : Array.isArray(item.options)
          ? item.options
          : undefined,
    };
    if (!unique.has(normalized.id)) unique.set(normalized.id, normalized);
  }
  return [...unique.values()];
}

async function readMarketplaceCategories(platform: Platform, vendorId: string) {
  const key = `${platform}:${vendorId}`;
  const cached = categoryCache.get(key);
  if (cached && cached.expiresAt > Date.now())
    return { categories: cached.categories, stale: false };
  const existing = categoryInflight.get(key);
  if (existing) return existing;

  const request = (async () => {
    if (platform === 'snapp') return { categories: [], stale: false };
    const response =
      platform === 'basalaam'
        ? await bslGetCategories(vendorId)
        : await dgkOpenApiRequest({ vendorId, method: 'GET', path: ['categories', 'tree'] });
    const categories = normalizeCategories(unwrap(response));
    categoryCache.set(key, { categories, expiresAt: Date.now() + CATEGORY_CACHE_TTL_MS });
    return { categories, stale: false };
  })();
  categoryInflight.set(key, request);
  try {
    return await request;
  } finally {
    if (categoryInflight.get(key) === request) categoryInflight.delete(key);
  }
}

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:read');
  await connectMongoose();

  const platform = req.nextUrl.searchParams.get('platform') as Platform | null;
  const vendorId = normalizeText(req.nextUrl.searchParams.get('vendorId'));
  const categoryId = normalizeText(req.nextUrl.searchParams.get('categoryId'));
  if (platform !== 'digikala' && platform !== 'basalaam' && platform !== 'snapp') {
    return NextResponse.json({ error: 'platform is required' }, { status: 400 });
  }

  const service = platform === 'digikala' ? 'dgk' : platform === 'basalaam' ? 'basalaam' : 'snapp';
  const configured = await getVendors(service).catch(() => []);
  const result: {
    platform: Platform;
    platformLabel: string;
    vendors: Array<Record<string, unknown>>;
    categories: Array<Record<string, unknown>>;
    selectedCategory: Record<string, unknown> | null;
    requiredAttributes: Array<Record<string, unknown>>;
    capabilities: ReturnType<typeof buildMarketplaceCapabilitySnapshot>;
    categoryTheme: CategoryTheme;
    source: string;
    warnings: string[];
  } = {
    platform,
    platformLabel: platformLabels[platform],
    vendors: normalizeVendors(service, configured),
    categories: [],
    selectedCategory: null as Record<string, unknown> | null,
    requiredAttributes: [] as Array<Record<string, unknown>>,
    capabilities: buildMarketplaceCapabilitySnapshot({
      platform,
      vendorId,
      source: 'configured',
    }),
    categoryTheme: 'no_color_no_size',
    source: 'marketplace',
    warnings: [],
  };

  if (!vendorId) {
    result.warnings.push('ابتدا غرفه مقصد را انتخاب کنید تا دسته‌بندی همان اتصال خوانده شود.');
    return NextResponse.json(result);
  }

  try {
    const categoryResult = await readMarketplaceCategories(platform, vendorId);
    result.categories = categoryResult.categories;
    if (categoryResult.stale) result.source = 'marketplace-stale-cache';
    if (categoryId) {
      const selected = result.categories.find((category) => String(category.id) === categoryId);
      result.selectedCategory = selected ?? {
        id: categoryId,
        titleFa: categoryId,
        path: categoryId,
      };
      if (platform === 'snapp') {
        result.warnings.push(
          'اسنپ‌شاپ در این workflow ساخت محصول را پشتیبانی نمی‌کند؛ ابتدا SKU موجود را متصل کنید.',
        );
      } else if (platform === 'digikala') {
        const [categoryValidationResult, attributesResult] = await Promise.allSettled([
          dgkOpenApiRequest({
            vendorId,
            method: 'GET',
            path: ['product-creation', 'category', categoryId, 'validation'],
          }),
          dgkOpenApiRequest({
            vendorId,
            method: 'GET',
            path: ['product-creation', 'attributes', categoryId],
          }),
        ]);
        if (categoryValidationResult.status === 'fulfilled') {
          const categoryValidation = unwrap(categoryValidationResult.value) as any;
          result.categoryTheme = normalizeCategoryTheme(
            categoryValidation?.bind?.category_data?.categoryTheme,
          );
        } else {
          result.warnings.push('نوع تنوع دسته از اتصال مقصد خوانده نشد؛ پیش‌نمایش را تکمیل کنید.');
        }
        if (attributesResult.status === 'fulfilled') {
          result.requiredAttributes = normalizeRequiredAttributes(unwrap(attributesResult.value));
        } else {
          const error = attributesResult.reason;
          result.warnings.push(
            `ویژگی‌های اجباری این دسته خوانده نشد: ${String(error?.message || 'خطای اتصال').slice(0, 180)}`,
          );
        }
      } else {
        try {
          const attributes = await (async () => {
            const { bslGetCategoryAttributes } = await import('@/services/basalaam/core');
            return bslGetCategoryAttributes(vendorId, Number(categoryId));
          })();
          result.requiredAttributes = normalizeRequiredAttributes(unwrap(attributes));
        } catch (error: any) {
          result.warnings.push(
            `ویژگی‌های اجباری این دسته خوانده نشد: ${String(error?.message || 'خطای اتصال').slice(0, 180)}`,
          );
        }
      }
    }
    if (!result.categories.length) {
      result.warnings.push('مارکت‌پلیس پاسخ داد اما فهرست دسته‌بندی قابل نمایش نداشت.');
    }
  } catch (error: any) {
    result.source = 'marketplace-unavailable';
    const stale = categoryCache.get(`${platform}:${vendorId}`)?.categories ?? [];
    if (stale.length) {
      result.source = 'marketplace-stale-cache';
      result.categories = stale;
      result.warnings.push(
        'ارتباط زنده با مارکت‌پلیس موقتاً در دسترس نیست؛ آخرین دسته‌بندی معتبر نمایش داده شد. برای ثبت نهایی، اتصال زنده لازم است.',
      );
    }
    result.warnings.push(
      `دریافت دسته‌بندی‌های ${result.platformLabel} ناموفق بود: ${String(error?.message || 'خطای اتصال').slice(0, 240)}`,
    );
  }

  return NextResponse.json(result, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON نامعتبر است' }, { status: 400 });
  }
  if (body?.action !== 'reserve_codes') {
    return NextResponse.json({ error: 'action نامعتبر است' }, { status: 400 });
  }
  const sourceProductId = String(body?.sourceProductId ?? '').trim();
  const prefix = String(body?.prefix ?? '').trim();
  const variantIds = Array.isArray(body?.variantIds) ? body.variantIds.map(String) : undefined;
  if (!sourceProductId || !prefix) {
    return NextResponse.json(
      { error: 'sourceProductId و prefix برای رزرو کد الزامی است' },
      { status: 400 },
    );
  }
  try {
    const result = await reserveAndAssignProductVariantCodes({
      sourceProductId,
      prefix,
      variantIds,
    });
    if (result.status === 'not_found') {
      return NextResponse.json({ error: 'محصول منبع پیدا نشد' }, { status: 404 });
    }
    logAuditLater({
      action: 'update',
      entity: 'product',
      entityId: sourceProductId,
      entityLabel: sourceProductId,
      summary: `رزرو ${result.assigned.length} کد فروشنده برای واریانت‌های محصول`,
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      metadata: {
        sourceProductId,
        prefix: result.prefix,
        reserved: result.reserved,
        assigned: result.assigned.length,
        skippedVariantIds: result.skippedVariantIds,
      },
      ...requestContext(req),
    });
    return NextResponse.json(result, { status: result.status === 'partial' ? 207 : 200 });
  } catch (error: any) {
    return NextResponse.json(
      { error: String(error?.message || 'رزرو کد فروشنده ناموفق بود').slice(0, 240) },
      { status: 502 },
    );
  }
}
