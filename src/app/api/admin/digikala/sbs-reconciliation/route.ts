import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission, HttpError } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { dgkSyncShipBySellerOrders } from '@/services/digikala/sync-sbs-orders';
import { listSbsReconciliation } from '@/services/digikala/sbs-reconciliation';

const querySchema = z.object({
  status: z.enum(['pending', 'resolved', 'ambiguous', 'failed']).optional(),
  vendorId: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    throw error;
  }
  await connectMongoose();
  const query = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!query.success) return jsonError(400, 'فیلتر reconciliation نامعتبر است');
  return NextResponse.json(await listSbsReconciliation(query.data));
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:write');
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    throw error;
  }
  const body = z
    .object({ vendorId: z.string().trim().min(1) })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return jsonError(400, 'vendorId نامعتبر است');
  await connectMongoose();
  await dgkSyncShipBySellerOrders(body.data.vendorId);
  return NextResponse.json({ ok: true, vendorId: body.data.vendorId, mode: 'read-only-reconcile' });
}
