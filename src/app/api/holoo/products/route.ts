import { NextRequest, NextResponse } from 'next/server';

import { createHolooProduct, listHolooProducts, updateHolooProduct } from '@/holoo';
import { holooErrorResponse } from '@/holoo/http';
import { jsonError } from '@/lib/http';
import type { HolooProductListParams } from '@/holoo';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

const LIST_KEYS: (keyof HolooProductListParams)[] = [
  'code',
  'date.from',
  'date.to',
  'maingrouperpcode',
  'sidegrouperpcode',
  'getimage',
];

function productCreatePayload(body: any) {
  return {
    name: String(body?.name ?? '').trim(),
    code: body?.code ? String(body.code).trim() : undefined,
    sidegrouperpcode: String(body?.sidegrouperpcode ?? '').trim(),
    uniterpcode: body?.uniterpcode ? String(body.uniterpcode).trim() : undefined,
    buyprice: body?.buyprice ? Number(body.buyprice) : undefined,
    sellprice: body?.sellprice ? Number(body.sellprice) : undefined,
  };
}

function productUpdatePayload(body: any) {
  return {
    erpcode: String(body?.erpcode ?? '').trim(),
    name: body?.name ? String(body.name).trim() : undefined,
    code: body?.code ? String(body.code).trim() : undefined,
    uniterpcode: body?.uniterpcode ? String(body.uniterpcode).trim() : undefined,
    buyprice: body?.buyprice ? Number(body.buyprice) : undefined,
    sellprice: body?.sellprice ? Number(body.sellprice) : undefined,
  };
}

/**
 * GET /api/holoo/products — list goods (کالا), paginated.
 *
 * Holoo's /Product returns the whole (optionally group-filtered) list with no
 * paging, so we page in-memory: accept `page` (1-based) and `limit` (default 20)
 * and return `{ products, total, page, limit }` so the table can paginate.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const sp = req.nextUrl.searchParams;
  const params: Record<string, string> = {};
  for (const key of LIST_KEYS) {
    const value = sp.get(key);
    if (value !== null && value !== '') params[key] = value;
  }

  const page = Math.max(1, Number(sp.get('page')) || 1);
  const limit = Math.min(200, Math.max(1, Number(sp.get('limit')) || 20));

  try {
    const all = await listHolooProducts(params as HolooProductListParams);
    const total = all.length;
    const start = (page - 1) * limit;
    const products = all.slice(start, start + limit);
    return NextResponse.json({ products, total, page, limit });
  } catch (error) {
    return holooErrorResponse(error, req.nextUrl.pathname, req.method);
  }
}

/** POST /api/holoo/products — create a product under a side group. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }
  if (!body?.name || typeof body.name !== 'string' || !body.name.trim()) {
    return jsonError(400, 'نام کالا الزامی است');
  }
  if (!body?.sidegrouperpcode || typeof body.sidegrouperpcode !== 'string') {
    return jsonError(400, 'sidegrouperpcode (گروه فرعی) الزامی است');
  }
  try {
    const payload = productCreatePayload(body);
    const result = await createHolooProduct(payload);
    logAuditLater({
      action: 'create',
      entity: 'holooProduct',
      entityLabel: String(body.name),
      summary: 'ایجاد کالا در هلو',
      actor: actorFromRequestHeaders(req),
      severity: 'high',
      metadata: {
        name: payload.name,
        code: payload.code,
        sidegrouperpcode: payload.sidegrouperpcode,
        result,
      },
      ...requestContext(req),
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return holooErrorResponse(error, req.nextUrl.pathname, req.method);
  }
}

/** PUT /api/holoo/products — update an existing product by ErpCode. */
export async function PUT(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }
  if (!body?.erpcode || typeof body.erpcode !== 'string') {
    return jsonError(400, 'erpcode کالا الزامی است');
  }
  try {
    const payload = productUpdatePayload(body);
    const result = await updateHolooProduct(payload);
    logAuditLater({
      action: 'update',
      entity: 'holooProduct',
      entityId: payload.erpcode,
      entityLabel: String(payload.name ?? payload.erpcode),
      summary: 'ویرایش کالا در هلو',
      actor: actorFromRequestHeaders(req),
      changes: Object.entries(payload)
        .filter(([, value]) => value !== undefined)
        .map(([field, after]) => ({ field, after })),
      severity: 'high',
      metadata: { erpcode: payload.erpcode, result },
      ...requestContext(req),
    });
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    return holooErrorResponse(error, req.nextUrl.pathname, req.method);
  }
}
