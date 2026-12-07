import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { requirePermission } from '@/lib/auth';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';

export const runtime = 'nodejs';

const preferenceSchema = z.object({
  vendorId: z.string().trim().min(1),
  callbackUrl: z.string().trim().optional().default(''),
  defaultWarehouseId: z.string().trim().optional().default(''),
  defaultBoxSizeId: z.string().trim().optional().default(''),
  defaultCityIds: z.string().trim().optional().default(''),
  defaultTimeScopeIds: z.string().trim().optional().default(''),
  defaultCancellationReasonId: z.string().trim().optional().default(''),
  defaultLeadTime: z.string().trim().optional().default(''),
  questionAnswerTemplate: z.string().trim().optional().default(''),
});

export type DigikalaOpenApiPreferences = z.infer<typeof preferenceSchema>;

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:read');

  const vendorId = req.nextUrl.searchParams.get('vendorId')?.trim();
  if (!vendorId) return NextResponse.json({ error: 'vendorId is needed' }, { status: 400 });

  const data = await getServiceInfo<Partial<DigikalaOpenApiPreferences>>(
    'dgk',
    'open-api-preferences',
    vendorId,
  );
  return NextResponse.json({ data: data ?? {} });
}

export async function POST(req: NextRequest) {
  const user = await requirePermission(req, 'products:write');

  const data = preferenceSchema.parse(await req.json());
  const before = await getServiceInfo<Partial<DigikalaOpenApiPreferences>>(
    'dgk',
    'open-api-preferences',
    data.vendorId,
  );
  await setServiceInfo('dgk', 'open-api-preferences', data.vendorId, data);
  logAuditLater({
    action: 'update',
    entity: 'digikalaOpenApiPreferences',
    entityId: data.vendorId,
    entityLabel: `تنظیمات Open API دیجیکالا ${data.vendorId}`,
    summary: 'به‌روزرسانی تنظیمات Open API دیجیکالا',
    actor: actorFromUser(user),
    changes: [
      { field: 'callbackUrl', before: before?.callbackUrl, after: data.callbackUrl },
      {
        field: 'defaultWarehouseId',
        before: before?.defaultWarehouseId,
        after: data.defaultWarehouseId,
      },
      { field: 'defaultBoxSizeId', before: before?.defaultBoxSizeId, after: data.defaultBoxSizeId },
      { field: 'defaultLeadTime', before: before?.defaultLeadTime, after: data.defaultLeadTime },
    ],
    ...requestContext(req),
    metadata: {
      vendorId: data.vendorId,
      defaultCityIds: data.defaultCityIds,
      defaultTimeScopeIds: data.defaultTimeScopeIds,
      defaultCancellationReasonId: data.defaultCancellationReasonId,
      hasQuestionAnswerTemplate: Boolean(data.questionAnswerTemplate),
    },
    severity: 'medium',
  });
  return NextResponse.json({ data });
}
