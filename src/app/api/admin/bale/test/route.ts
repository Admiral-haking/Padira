import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { testBaleConnection } from '@/lib/bale';

export async function POST(request: NextRequest) {
  await requirePermission(request, 'users:write');
  try {
    const body = (await request.json().catch(() => ({}))) as { chatId?: string };
    const result = await testBaleConnection(body.chatId);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در تست ربات بله';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
