import { NextRequest, NextResponse } from 'next/server';

import { logAuditLater, requestContext } from '@/observability/audit-log';
import { validateTorobJwt } from '@/services/torob/auth';
import { TOROB_JSON_HEADERS } from '@/services/torob/constants';
import {
  getTorobV3ProductsByPage,
  getTorobV3ProductsByProductIdCursor,
  getTorobV3ProductsByUniques,
  getTorobV3ProductsByUrls,
} from '@/services/torob/product-feed';
import { parseTorobV3Request, TorobV3RequestError } from '@/services/torob/product-feed-contract';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function jsonResponse(body: unknown, init?: ResponseInit): NextResponse {
  return NextResponse.json(body, {
    ...init,
    headers: {
      ...TOROB_JSON_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}

function auditTorobProductRequest(req: NextRequest, metadata: Record<string, unknown>) {
  logAuditLater({
    action: 'other',
    entity: 'torobFeed',
    entityLabel: String(metadata.mode ?? 'products'),
    summary: 'درخواست فید محصول ترب',
    actor: { name: 'Torob API', roles: ['system'] },
    severity: 'low',
    metadata,
    ...requestContext(req),
  });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await validateTorobJwt(req);
  } catch (error) {
    return jsonResponse(
      { error: error instanceof Error ? error.message : 'invalid_token' },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, { status: 400 });
  }

  try {
    const request = parseTorobV3Request(body);

    if (request.mode === 'page_urls') {
      const result = await getTorobV3ProductsByUrls(request.pageUrls);
      auditTorobProductRequest(req, { mode: request.mode, count: request.pageUrls.length });
      return jsonResponse(result);
    }

    if (request.mode === 'page_uniques') {
      const result = await getTorobV3ProductsByUniques(request.pageUniques);
      auditTorobProductRequest(req, { mode: request.mode, count: request.pageUniques.length });
      return jsonResponse(result);
    }

    if (request.mode === 'product_id_desc') {
      const result = await getTorobV3ProductsByProductIdCursor(request.cursor);
      auditTorobProductRequest(req, {
        mode: request.mode,
        cursorPage: request.cursor?.page ?? 1,
        total: result.total,
      });
      return jsonResponse(result);
    }

    const result = await getTorobV3ProductsByPage(request.page, request.sort);
    auditTorobProductRequest(req, {
      mode: request.mode,
      page: request.page,
      sort: request.sort,
      total: result.total,
    });
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof TorobV3RequestError) {
      return jsonResponse({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
