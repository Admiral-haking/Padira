import { NextRequest, NextResponse } from 'next/server';

import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import { getHolooStockLimitConfig, setHolooStockLimitConfig } from '@/services/holoo/stock-limit';
import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { jsonError } from '@/lib/http';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

/** GET — read Holoo sync config (virtual side-group for auto-created products). */
export async function GET(): Promise<NextResponse> {
  const [cfg, stockLimit] = await Promise.all([
    getServiceInfo<{ erpcode?: string }>('holoo', 'config:virtual_sidegroup', HOLOO_CONNECTION_ID),
    getHolooStockLimitConfig(),
  ]);
  return NextResponse.json({ virtualSidegroupErpcode: cfg?.erpcode || '', stockLimit });
}

/** POST { virtualSidegroupErpcode } — set the virtual side-group. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }
  const erpcode = String(body?.virtualSidegroupErpcode ?? '').trim();
  const stockLimit =
    body?.stockLimit && typeof body.stockLimit === 'object'
      ? await setHolooStockLimitConfig({
          enabled: Boolean(body.stockLimit.enabled),
          source: body.stockLimit.source === 'warehouse' ? 'warehouse' : 'holoo',
          blockUnknown: Boolean(body.stockLimit.blockUnknown),
        })
      : await getHolooStockLimitConfig();
  if ('virtualSidegroupErpcode' in body) {
    await setServiceInfo('holoo', 'config:virtual_sidegroup', HOLOO_CONNECTION_ID, { erpcode });
  }
  logAuditLater({
    action: 'update',
    entity: 'holooConfig',
    entityId: 'virtual_sidegroup',
    entityLabel: erpcode,
    summary: 'ویرایش گروه مجازی هلو',
    actor: actorFromRequestHeaders(req),
    changes: [
      ...(body?.virtualSidegroupErpcode !== undefined
        ? [{ field: 'virtualSidegroupErpcode', after: erpcode }]
        : []),
      ...(body?.stockLimit !== undefined ? [{ field: 'stockLimit', after: stockLimit }] : []),
    ],
    severity: 'high',
    ...requestContext(req),
  });
  return NextResponse.json({ ok: true, virtualSidegroupErpcode: erpcode, stockLimit });
}
