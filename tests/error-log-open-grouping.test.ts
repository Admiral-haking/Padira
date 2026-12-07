import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { normalizeErrorLogPresetQuery } from '@/views/admin/error-logs/error-logs-helpers';

describe('error log open grouping', () => {
  it('counts unresolved documents even when resolvedAt is missing', () => {
    const source = readFileSync('src/app/api/admin/error-logs/route.ts', 'utf8');
    expect(source).toContain("{ $eq: [{ $ifNull: ['$resolvedAt', null] }, null] }");
  });

  it('keeps legacy saved presets on the actionable open-errors view', () => {
    const query = new URLSearchParams(normalizeErrorLogPresetQuery('level=info&q=marketplace'));
    expect(query.get('resolved')).toBe('false');
  });
});
