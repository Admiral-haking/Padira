import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { applyVariantsAssistantPlan } from '@/services/inventory/variantsAssistantActions';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

const schema = z.object({
  confirmed: z.literal(true),
  variantIds: z.array(z.string().trim().min(1)).min(1).max(250),
  apply: z.enum(['stock', 'price', 'both']).default('both'),
});

export async function POST(request: NextRequest) {
  try {
    const user = await requirePermission(request, 'products:write');
    const input = schema.parse(await request.json());
    await connectMongoose();
    const plan = await applyVariantsAssistantPlan(input);
    const summary = plan.results;
    logAuditLater({
      action: 'update',
      entity: 'inventory-variants-assistant',
      summary: 'اعمال گروهی اصلاح موجودی و قیمت با دستیار تنوع محصولات',
      actor: actorFromUser(user),
      severity: 'high',
      metadata: { apply: input.apply, requested: input.variantIds.length, summary },
      ...requestContext(request),
    });
    return NextResponse.json({
      ok: true,
      requested: input.variantIds.length,
      found: plan.found,
      succeeded: summary.filter((row) => row.status === 'fulfilled').length,
      failed: summary.filter((row) => row.status === 'rejected').length,
      results: summary,
    });
  } catch (error) {
    const status = Number((error as { status?: unknown })?.status);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'اعمال گروهی دستیار ناموفق بود' },
      { status: Number.isFinite(status) && status >= 400 ? status : 400 },
    );
  }
}
