import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getFaratamasConfigStatus } from '@/services/faratamas/client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'integrations:admin');
  return NextResponse.json({ data: getFaratamasConfigStatus() });
}
