import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import {
  searchSite,
  SEARCH_SORT_OPTIONS,
  type SearchScope,
  type SearchSortOption,
} from '@/services/search/searchIndex';

export const runtime = 'nodejs';

const SCOPES = new Set<SearchScope>(['all', 'product', 'blogPost', 'page', 'category']);
const SORTS = new Set<SearchSortOption>(SEARCH_SORT_OPTIONS);

function parseNumber(value: string | null, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const params = req.nextUrl.searchParams;
  const q = params.get('q') ?? '';
  const rawScope = params.get('scope') ?? 'all';
  if (!SCOPES.has(rawScope as SearchScope)) {
    return jsonError(400, 'Invalid search scope');
  }
  const rawSort = params.get('sort') ?? 'relevance';
  if (!SORTS.has(rawSort as SearchSortOption)) {
    return jsonError(400, 'Invalid search sort');
  }

  await connectMongoose();

  const result = await searchSite({
    q,
    scope: rawScope as SearchScope,
    limit: parseNumber(params.get('limit'), 20),
    skip: parseNumber(params.get('skip'), 0),
    sort: rawSort as SearchSortOption,
  });

  return NextResponse.json(result);
}
