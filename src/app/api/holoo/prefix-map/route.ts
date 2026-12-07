import { NextRequest, NextResponse } from 'next/server';

import ProductModel from '@/business/model-access/catalog/Product';
import {
  getPrefixSidegroupMap,
  listHolooSideGroups,
  setPrefixSidegroupMap,
  type PrefixSidegroupMap,
} from '@/holoo';
import { holooErrorResponse } from '@/holoo/http';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

/**
 * Scan every variant barcode and collect the distinct accounting prefixes
 * (the part before the first "-"), with a sample barcode + count for each.
 */
async function collectPrefixes(): Promise<
  Array<{ prefix: string; sample: string; count: number }>
> {
  // The old `.limit(5000)` silently omitted prefixes that appeared only in
  // later catalog records. Those variants could never be assigned a SideGroup
  // and consequently neither product nor invoice could reach Holoo.
  const rows = await ProductModel.aggregate<{
    _id: string;
    sample: string;
    count: number;
  }>([
    { $unwind: '$variants' },
    { $match: { 'variants.barcode': { $type: 'string', $regex: /^[^-]+-.+/ } } },
    {
      $project: {
        barcode: { $trim: { input: '$variants.barcode' } },
        prefix: { $arrayElemAt: [{ $split: ['$variants.barcode', '-'] }, 0] },
      },
    },
    { $match: { prefix: { $ne: '' } } },
    { $group: { _id: '$prefix', sample: { $first: '$barcode' }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);
  return rows.map((row) => ({ prefix: row._id, sample: row.sample, count: row.count }));
}

/**
 * GET /api/holoo/prefix-map — everything the admin needs to link accounting
 * prefixes to Holoo side-groups: the side-group list, the prefixes found in the
 * catalog, and the current prefix → side-group ErpCode map.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    await connectMongoose();
    const [sideGroups, prefixes, map] = await Promise.all([
      listHolooSideGroups(),
      collectPrefixes(),
      getPrefixSidegroupMap(),
    ]);
    return NextResponse.json({ sideGroups, prefixes, map });
  } catch (error) {
    return holooErrorResponse(error, req.nextUrl.pathname, req.method);
  }
}

/**
 * POST — link a prefix to a side-group. Accepts either:
 *   { prefix, erpcode }  — set/clear one link
 *   { map }              — replace the whole map
 * Never creates side-groups; the admin picks from existing ones. Idempotent:
 * re-linking the same prefix→erpcode leaves the map unchanged.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }

  const current = await getPrefixSidegroupMap();
  let next: PrefixSidegroupMap = { ...current };

  if (body?.map && typeof body.map === 'object') {
    next = {};
    for (const [k, v] of Object.entries(body.map as Record<string, unknown>)) {
      const erp = String(v ?? '').trim();
      if (k && erp) next[String(k).trim()] = erp;
    }
  } else if (body?.prefix) {
    const prefix = String(body.prefix).trim();
    const erp = String(body?.erpcode ?? '').trim();
    if (erp) next[prefix] = erp;
    else delete next[prefix];
  } else {
    return jsonError(400, 'prefix یا map لازم است');
  }

  await setPrefixSidegroupMap(next);
  logAuditLater({
    action: 'update',
    entity: 'holooPrefixMap',
    summary: 'ویرایش اتصال پیشوند حسابداری به گروه هلو',
    actor: actorFromRequestHeaders(req),
    changes: [{ field: 'map', before: current, after: next }],
    severity: 'high',
    ...requestContext(req),
  });
  return NextResponse.json({ ok: true, map: next });
}
