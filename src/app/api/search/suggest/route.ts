import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { suggestSearch } from '@/services/search/searchIndex';

export const runtime = 'nodejs';

function parseLimit(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const q = params.get('q') ?? '';

  if (!q.trim()) {
    return NextResponse.json(
      { query: '', suggestions: [] },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  await connectMongoose();

  const result = await suggestSearch({ q, limit: parseLimit(params.get('limit'), 8) });

  return NextResponse.json(result, {
    // Short shared cache: identical prefixes are common across users, but the
    // catalog changes often enough that a long TTL would serve stale titles.
    headers: { 'Cache-Control': 'public, max-age=30, s-maxage=60' },
  });
}
