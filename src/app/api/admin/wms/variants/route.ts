import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import {
  getWmsVariantCatalog,
  type WmsVariantCatalogFilters,
} from '@/services/wms/variantCatalogService';

export const runtime = 'nodejs';

const STATUSES = new Set(['all', 'active', 'inactive', 'draft', 'archived']);
const STOCK_FILTERS = new Set(['all', 'in_stock', 'low_stock', 'out_of_stock']);
const IMAGE_FILTERS = new Set(['all', 'with_image', 'missing_image']);
const SORTS = new Set(['updated_desc', 'stock_asc', 'stock_desc', 'price_asc', 'price_desc']);

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function enumParam<T extends string>(value: string | null, allowed: Set<string>, fallback: T): T {
  return allowed.has(value ?? '') ? (value as T) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    const params = req.nextUrl.searchParams;
    const filters: WmsVariantCatalogFilters = {
      q: params.get('q') ?? undefined,
      page: intParam(params.get('page'), 1),
      limit: intParam(params.get('limit'), 24),
      status: enumParam(params.get('status'), STATUSES, 'all'),
      stock: enumParam(params.get('stock'), STOCK_FILTERS, 'all'),
      image: enumParam(params.get('image'), IMAGE_FILTERS, 'all'),
      sort: enumParam(params.get('sort'), SORTS, 'updated_desc'),
    };

    return NextResponse.json(await getWmsVariantCatalog(filters));
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonError(error.status, error.message);
    }
    const message = error instanceof Error ? error.message : 'خطا در دریافت واریانت‌ها.';
    return jsonError(500, message);
  }
}
