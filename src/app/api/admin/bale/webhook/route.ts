import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { getBaleWebhookInfo, setBaleWebhook } from '@/lib/bale';

export async function GET(request: NextRequest) {
  await requirePermission(request, 'users:read');
  try {
    const info = await getBaleWebhookInfo();
    return NextResponse.json({ ok: true, info });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در دریافت وضعیت وبهوک بله';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}

export async function POST(request: NextRequest) {
  await requirePermission(request, 'users:write');
  try {
    const result = await setBaleWebhook();
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در ثبت وبهوک بله';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
