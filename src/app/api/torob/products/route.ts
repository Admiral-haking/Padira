import { NextRequest, NextResponse } from 'next/server';

import { TOROB_JSON_HEADERS, TOROB_PAGE_SIZE } from '@/services/torob/constants';
import {
  getTorobLegacyProducts,
  normalizeTorobLegacyPageSize,
  parseTorobPositiveInt,
} from '@/services/torob/product-feed';
import { POST as postV3Products } from '@/app/api/torob/v3/products/route';

export const runtime = 'nodejs';

function getFirstFormValue(value: FormDataEntryValue | null): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function getJsonValue(body: Record<string, unknown>, key: string): string | null {
  const value = body[key];
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

async function readLegacyPostParams(req: NextRequest): Promise<{
  page: string | null;
  pageUnique: string | null;
  pageUrl: string | null;
} | null> {
  const contentType = req.headers.get('content-type')?.toLowerCase() ?? '';

  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || Array.isArray(body)) return null;
    if (!body.page_unique && !body.page_url) return null;
    return {
      page: getJsonValue(body, 'page'),
      pageUnique: getJsonValue(body, 'page_unique'),
      pageUrl: getJsonValue(body, 'page_url'),
    };
  }

  if (
    contentType.includes('application/x-www-form-urlencoded') ||
    contentType.includes('multipart/form-data')
  ) {
    const form = await req.formData().catch(() => null);
    if (!form) return null;
    return {
      page: getFirstFormValue(form.get('page')),
      pageUnique: getFirstFormValue(form.get('page_unique')),
      pageUrl: getFirstFormValue(form.get('page_url')),
    };
  }

  const text = await req.text().catch(() => '');
  const params = new URLSearchParams(text);
  return {
    page: params.get('page'),
    pageUnique: params.get('page_unique'),
    pageUrl: params.get('page_url'),
  };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const page = parseTorobPositiveInt(params.get('page'), 1);
  const pageSize = normalizeTorobLegacyPageSize(
    params.get('page_size') ?? params.get('pageSize') ?? params.get('limit'),
  );

  const result = await getTorobLegacyProducts({
    page,
    pageSize,
    productIdOrSlug: params.get('product_id'),
    pageUrl: params.get('page_url') ?? params.get('url'),
  });

  return NextResponse.json(result.products, { headers: TOROB_JSON_HEADERS });
}

// Torob support was given this exact URL. Keep the legacy GET feed here, and
// accept both deprecated Product API v2 form posts and Product API v3 JWT posts.
export async function POST(req: NextRequest): Promise<NextResponse> {
  const hasTorobToken = Boolean(req.headers.get('X-Torob-Token'));
  if (hasTorobToken) {
    return postV3Products(req);
  }

  const params = await readLegacyPostParams(req);
  if (!params) {
    return NextResponse.json({ error: 'Invalid request parameters' }, { status: 400 });
  }

  const result = await getTorobLegacyProducts({
    page: parseTorobPositiveInt(params.page, 1),
    pageSize: TOROB_PAGE_SIZE,
    productIdOrSlug: params.pageUnique,
    pageUrl: params.pageUrl,
  });

  return NextResponse.json(
    {
      count: result.total,
      max_pages: Math.max(1, result.totalPages),
      products: result.products,
    },
    { headers: TOROB_JSON_HEADERS },
  );
}
