import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import {
  deleteBulkPreset,
  listBulkPresets,
  saveBulkPreset,
} from '@/services/catalog/bulk-variant-operation';
export const runtime = 'nodejs';
const actor = (req: NextRequest) => req.headers.get('x-user-id') || 'unknown';
export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:read');
  await connectMongoose();
  return NextResponse.json({ ok: true, data: await listBulkPresets(actor(req)) });
}
export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  const body = await req.json();
  const name = String(body?.name ?? '').trim();
  if (!name || !body?.payload || typeof body.payload !== 'object')
    return NextResponse.json({ error: 'نام و تنظیمات preset الزامی است' }, { status: 400 });
  const data = await saveBulkPreset(name, actor(req), body.payload);
  return NextResponse.json({ ok: true, data }, { status: 201 });
}
export async function DELETE(req: NextRequest) {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  const name = req.nextUrl.searchParams.get('name')?.trim();
  if (!name) return NextResponse.json({ error: 'نام preset الزامی است' }, { status: 400 });
  const result = await deleteBulkPreset(name, actor(req));
  return NextResponse.json({ ok: result.deletedCount === 1 });
}
