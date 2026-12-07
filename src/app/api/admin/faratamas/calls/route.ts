import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { requirePermission } from '@/lib/auth';
import { logErrorLater } from '@/observability/error-log';
import { FaratamasApiError } from '@/services/faratamas/client';
import { listCachedFaratamasCalls, syncFaratamasCalls } from '@/services/faratamas/calls';
import { maskFaratamasPhone } from '@/services/faratamas/contracts';

export const runtime = 'nodejs';

const filtersSchema = z.object({
  from: z.string().trim().max(32).optional(),
  to: z.string().trim().max(32).optional(),
  party: z.string().trim().max(64).optional(),
  source: z.string().trim().max(64).optional(),
  destination: z.string().trim().max(64).optional(),
  type: z.coerce.number().int().min(1).max(3).optional(),
  status: z.coerce.number().int().min(1).max(5).optional(),
  skip: z.coerce.number().int().min(0).max(1_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

function safeProviderError(error: unknown) {
  if (error instanceof FaratamasApiError) {
    return { code: error.code, status: error.status };
  }
  return { code: 'UNKNOWN_PROVIDER_ERROR', status: 502 };
}

export async function GET(req: NextRequest) {
  await requirePermission(req, 'integrations:admin');
  const parsed = filtersSchema.safeParse(Object.fromEntries(req.nextUrl.searchParams.entries()));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'فیلترهای تماس معتبر نیست.', issues: parsed.error.issues },
      { status: 400 },
    );
  }

  try {
    const result = await syncFaratamasCalls(parsed.data);
    return NextResponse.json({
      source: 'provider',
      totalCount: result.totalCount,
      items: result.items.map((item) => ({
        ...item,
        phoneNumber: maskFaratamasPhone(item.phoneNumber),
      })),
    });
  } catch (error) {
    const providerError = safeProviderError(error);
    logErrorLater({
      category: 'api',
      source: 'faratamas.calls.list',
      message: 'Faratamas call list request failed',
      statusCode: providerError.status,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { code: providerError.code },
    });
    try {
      const cached = await listCachedFaratamasCalls(parsed.data.limit);
      return NextResponse.json({
        source: 'cache',
        warning: 'ارتباط با فراتماس برقرار نشد؛ آخرین دادهٔ ذخیره‌شده نمایش داده می‌شود.',
        providerError: { code: providerError.code },
        totalCount: cached.length,
        items: cached,
      });
    } catch {
      return NextResponse.json(
        { error: 'دریافت گزارش تماس‌های فراتماس ناموفق بود.', code: providerError.code },
        { status: providerError.status },
      );
    }
  }
}
