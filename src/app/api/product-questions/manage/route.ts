import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { listQuestions } from '@/services/reviews/questionService';

/** Admin: list product questions for moderation. */
export async function GET(request: NextRequest) {
  await connectMongoose();
  await requirePermission(request, 'orders:read');

  const url = new URL(request.url);
  const result = await listQuestions({
    status: url.searchParams.get('status'),
    page: Number(url.searchParams.get('page') ?? 1) || 1,
    pageSize: Number(url.searchParams.get('pageSize') ?? 30) || 30,
  });

  return NextResponse.json({
    data: result.items,
    total: result.total,
    page: result.page,
    pageSize: result.pageSize,
  });
}
