import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { FaratamasApiError, getFaratamasRecording } from '@/services/faratamas/client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ linkedId: string }> }) {
  await requirePermission(req, 'integrations:admin');
  const { linkedId } = await params;
  try {
    const recording = await getFaratamasRecording(linkedId);
    if (recording.status === 204 || !recording.body) {
      return new NextResponse(null, { status: 204 });
    }
    return new NextResponse(recording.body, {
      status: 200,
      headers: {
        'Content-Type': recording.contentType ?? 'audio/mpeg',
        'Content-Disposition': 'inline',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    const status = error instanceof FaratamasApiError ? error.status : 502;
    const code = error instanceof FaratamasApiError ? error.code : 'UNKNOWN_PROVIDER_ERROR';
    return NextResponse.json({ error: 'دریافت ضبط تماس ممکن نیست.', code }, { status });
  }
}
