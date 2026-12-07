import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { loadTapinOptions } from '@/services/tapin/options';
import { TapinError } from '@/services/tapin/client';

export async function GET(request: NextRequest) {
  await requirePermission(request, 'orders:read');
  try {
    const shopId = new URL(request.url).searchParams.get('shopId')?.trim() || undefined;
    const options = await loadTapinOptions(shopId);
    return NextResponse.json({
      data: options,
    });
  } catch (error) {
    if (error instanceof TapinError) {
      return NextResponse.json(
        { error: error.message, details: error.data },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: 'دریافت تنظیمات تاپین ناموفق بود.' }, { status: 502 });
  }
}
