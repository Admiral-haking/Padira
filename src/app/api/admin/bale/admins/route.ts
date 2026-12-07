import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { registerBaleAdminChat } from '@/lib/bale';
import { getSiteConfig } from '@/services/settings/settingsService';

function clean(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: NextRequest) {
  await requirePermission(request, 'users:write');
  await connectMongoose();
  try {
    const body = (await request.json().catch(() => ({}))) as { chatId?: string; role?: string };
    const chatId = clean(body.chatId);
    if (!/^-?\d+$/.test(chatId)) {
      return NextResponse.json(
        { ok: false, error: 'چت‌آی‌دی بله باید عددی باشد.' },
        { status: 400 },
      );
    }
    const role = body.role === 'senior' ? 'senior' : 'admin';
    const added = await registerBaleAdminChat(chatId, role);
    // Read the persisted document directly after the write. The normal Bale
    // config loader is cached for page reads and can otherwise hide a newly
    // added chat until the cache tag propagates across Next processes.
    const persisted = await getSiteConfig();
    const adminChatIds = String(persisted?.values?.baleAdminChatIds ?? '')
      .split(/[\n,]+/)
      .map((value) => value.trim())
      .filter(Boolean);
    const seniorAdminChatIds = String(persisted?.values?.baleSeniorAdminChatIds ?? '')
      .split(/[\n,]+/)
      .map((value) => value.trim())
      .filter(Boolean);
    return NextResponse.json({ ok: true, added, role, adminChatIds, seniorAdminChatIds });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'ثبت ادمین بله ناموفق بود.' },
      { status: 400 },
    );
  }
}
