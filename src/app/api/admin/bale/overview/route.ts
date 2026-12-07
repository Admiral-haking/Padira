import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { getBaleAdminOverview } from '@/lib/bale';

export async function GET(request: NextRequest) {
  await requirePermission(request, 'users:read');
  await connectMongoose();
  try {
    const data = await getBaleAdminOverview();
    return NextResponse.json({ ok: true, data });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در دریافت وضعیت ربات بله';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
