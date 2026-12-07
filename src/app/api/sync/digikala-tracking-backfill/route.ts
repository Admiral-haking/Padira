import { backfillDgkOrdersToTracking } from '@/services/digikala/backfill-tracking';
import { connectMongoose } from '@/lib/mongoose';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function GET() {
  await connectMongoose();
  const result = await backfillDgkOrdersToTracking();

  return NextResponse.json({ ok: true, result });
}
