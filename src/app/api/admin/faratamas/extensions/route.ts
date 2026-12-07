import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import {
  FaratamasApiError,
  getFaratamasExtensionStats,
  getFaratamasExtensions,
} from '@/services/faratamas/client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'integrations:admin');
  try {
    const [extensions, stats] = await Promise.all([
      getFaratamasExtensions(),
      getFaratamasExtensionStats(),
    ]);
    return NextResponse.json({ extensions, stats });
  } catch (error) {
    const status = error instanceof FaratamasApiError ? error.status : 502;
    const code = error instanceof FaratamasApiError ? error.code : 'UNKNOWN_PROVIDER_ERROR';
    return NextResponse.json({ error: 'دریافت داخلی‌های فراتماس ناموفق بود.', code }, { status });
  }
}
