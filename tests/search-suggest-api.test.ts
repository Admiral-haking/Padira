import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { GET as getSuggestions } from '@/app/api/search/suggest/route';
import { GET as getSearch } from '@/app/api/search/route';

function suggestRequest(query: string): NextRequest {
  const url = new URL('https://padira.example.com/api/search/suggest');
  if (query) url.searchParams.set('q', query);
  return new NextRequest(url, { method: 'GET', headers: { host: 'padira.example.com' } });
}

describe('search suggest API', () => {
  it('returns empty suggestions for a missing query without touching the database', async () => {
    const response = await getSuggestions(suggestRequest(''));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ query: '', suggestions: [] });
    expect(response.headers.get('cache-control')).toContain('no-store');
  });

  it('treats whitespace-only queries as empty', async () => {
    const response = await getSuggestions(suggestRequest('   '));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ query: '', suggestions: [] });
  });
});

function searchRequest(params: Record<string, string>): NextRequest {
  const url = new URL('https://padira.example.com/api/search');
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return new NextRequest(url, { method: 'GET', headers: { host: 'padira.example.com' } });
}

describe('search API parameter validation', () => {
  it('rejects an unknown sort option before touching the database', async () => {
    const response = await getSearch(searchRequest({ q: 'کفش', sort: 'bogus' }));
    expect(response.status).toBe(400);
  });

  it('rejects an unknown scope before touching the database', async () => {
    const response = await getSearch(searchRequest({ q: 'کفش', scope: 'bogus' }));
    expect(response.status).toBe(400);
  });
});
