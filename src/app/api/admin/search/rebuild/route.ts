import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import {
  completeBackgroundRequest,
  recordBackgroundRequest,
} from '@/services/sync/background-request-service';
import { rebuildSearchIndex } from '@/services/search/searchIndex';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'catalog:publish');
    await connectMongoose();
    const requestKey = `search-index-rebuild:${Math.floor(Date.now() / 60_000)}`;
    const accepted = await recordBackgroundRequest({
      requestKey,
      kind: 'search-index-rebuild',
      payload: {},
    });
    if (!accepted.inserted) {
      return NextResponse.json(
        { ok: true, queued: false, existing: true, requestId: accepted.id },
        { status: 200 },
      );
    }
    try {
      const result = await rebuildSearchIndex();
      await completeBackgroundRequest({
        requestKey,
        status: 'succeeded',
        executor: 'site-request',
      });
      return NextResponse.json(
        { ok: true, queued: false, executed: true, requestId: accepted.id, result },
        { status: 200 },
      );
    } catch (error) {
      await completeBackgroundRequest({
        requestKey,
        status: 'failed',
        executor: 'site-request',
        error: error instanceof Error ? error.message : String(error),
      }).catch(() => undefined);
      throw error;
    }
  } catch (error) {
    const status =
      typeof error === 'object' && error !== null && 'status' in error
        ? Number((error as { status?: unknown }).status)
        : 500;
    const message = error instanceof Error ? error.message : 'Failed to rebuild search index';
    return jsonError(Number.isFinite(status) ? status : 500, message);
  }
}
