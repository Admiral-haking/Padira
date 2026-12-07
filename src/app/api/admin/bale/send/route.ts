import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { sendBaleAdminMessage } from '@/lib/bale';

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: NextRequest) {
  await requirePermission(request, 'users:write');
  await connectMongoose();
  try {
    const body = (await request.json().catch(() => ({}))) as { chatId?: string; text?: string };
    const text = clean(body.text);
    if (!text) {
      return NextResponse.json({ ok: false, error: 'متن پیام بله خالی است.' }, { status: 400 });
    }
    await sendBaleAdminMessage(text, { chatId: clean(body.chatId) || undefined });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'خطا در ارسال پیام بله';
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
