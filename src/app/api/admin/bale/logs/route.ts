import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { BaleNotificationLogModel } from '@/business/model-access/notifications/BaleNotificationLog';

export async function GET(request: NextRequest) {
  await requirePermission(request, 'users:read');
  await connectMongoose();
  const limit = Math.min(Number(request.nextUrl.searchParams.get('limit')) || 50, 200);
  const logs = await BaleNotificationLogModel.find({}).sort({ createdAt: -1 }).limit(limit).lean();
  return NextResponse.json({ data: logs });
}
