import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import {
  isMarketplaceInventorySyncEnabled,
  updateSiteConfig,
  getSiteConfig,
} from '@/services/settings/settingsService';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  await requirePermission(request, 'products:read');
  return NextResponse.json({
    data: {
      inventorySyncEnabled: await isMarketplaceInventorySyncEnabled(),
      ordersRemainEnabled: true,
    },
  });
}

export async function POST(request: NextRequest) {
  const user = await requirePermission(request, 'products:write');
  const body = (await request.json().catch(() => ({}))) as { inventorySyncEnabled?: unknown };
  if (typeof body.inventorySyncEnabled !== 'boolean') {
    return NextResponse.json({ error: 'وضعیت سینک موجودی معتبر نیست.' }, { status: 400 });
  }
  const current = await getSiteConfig();
  await updateSiteConfig({
    values: {
      ...((current?.values ?? {}) as Record<string, unknown>),
      marketplaceInventorySyncEnabled: body.inventorySyncEnabled,
    },
  });
  logAuditLater({
    action: 'update',
    entity: 'marketplaceInventorySync',
    summary: body.inventorySyncEnabled
      ? 'فعال‌سازی سینک موجودی مارکت‌پلیس‌ها'
      : 'توقف سینک موجودی مارکت‌پلیس‌ها',
    actor: actorFromUser(user),
    severity: 'high',
    ...requestContext(request),
  });
  return NextResponse.json({
    data: { inventorySyncEnabled: body.inventorySyncEnabled, ordersRemainEnabled: true },
  });
}
