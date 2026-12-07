import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { sendBaleDailySummaryNow } from '@/lib/bale';

export async function POST(request: NextRequest) {
  await requirePermission(request, 'users:write');
  try {
    await sendBaleDailySummaryNow();
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در ارسال خلاصه فروش';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
