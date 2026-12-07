import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  buildUrl,
  formatRelativeDate,
  humanFailureExplanation,
  humanErrorKey,
  logLifecycleMeta,
  sourceExplanation,
  summarizeErrorMessage,
} from '@/views/admin/error-logs/error-logs-helpers';
import {
  describeChange,
  formatValue,
  humanFieldLabel,
} from '@/views/admin/audit-logs/audit-logs-helpers';

afterEach(() => {
  vi.useRealTimers();
});

describe('admin error log presentation helpers', () => {
  it('uses the same fallback identity for top fingerprints as grouped rows', () => {
    const route = readFileSync(resolve('src/app/api/admin/error-logs/route.ts'), 'utf8');
    expect(route).toContain('const fingerprintGroupKey =');
    expect(route).toContain("$strLenCP: { $ifNull: ['$fingerprint', ''] }");
    expect(route).toContain('fingerprintGroupKey');
  });

  it('does not present informational HTTP records as open errors', () => {
    expect(logLifecycleMeta({ level: 'info', resolvedAt: null } as never)).toEqual({
      label: 'ثبت‌شده',
      color: 'info',
      actionable: false,
    });
    expect(logLifecycleMeta({ level: 'error', resolvedAt: null } as never)).toEqual({
      label: 'باز',
      color: 'warning',
      actionable: true,
    });
    expect(
      sourceExplanation({
        level: 'info',
        category: 'marketplace',
        message: 'ok',
      } as never),
    ).toContain('در صف خطاهای باز قرار نمی‌گیرد');
  });

  it('keeps URL filters encoded and preserves the complete selected day', () => {
    const url = buildUrl({
      page: 2,
      q: 'Validation failed',
      level: 'error',
      category: 'sync',
      resolved: 'false',
      source: 'digikala.stock-update',
      requestId: 'req/1',
      from: '2026-09-28',
      to: '2026-09-28',
    });
    const params = new URL(url, 'https://example.test').searchParams;

    expect(params.get('page')).toBe('2');
    expect(params.get('q')).toBe('Validation failed');
    expect(params.get('source')).toBe('digikala.stock-update');
    expect(params.get('requestId')).toBe('req/1');
    expect(params.get('from')).toBe('2026-09-27T20:30:00.000Z');
    expect(params.get('to')).toBe('2026-09-28T20:29:59.999Z');
  });

  it('preserves the operator choice to group repeated fingerprints', () => {
    const url = buildUrl({
      page: 1,
      q: '',
      level: '',
      category: '',
      resolved: 'false',
      grouped: true,
    });
    expect(new URL(url, 'https://example.test').searchParams.get('grouped')).toBe('true');
  });

  it('formats relative time in Persian and handles missing values explicitly', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-29T12:00:00.000Z'));

    expect(formatRelativeDate('2026-09-29T11:58:00.000Z')).toContain('۲ دقیقه');
    expect(formatRelativeDate()).toBe('ثبت نشده');
    expect(formatRelativeDate('not-a-date')).toBe('نامشخص');
  });

  it('translates human labels without changing technical identifiers', () => {
    expect(humanErrorKey('statusCode')).toBe('کد وضعیت HTTP');
    expect(humanErrorKey('marketplace.stock.not.updated.zero')).toBe(
      'marketplace stock not updated zero',
    );
  });

  it('summarizes long provider payloads without losing short messages', () => {
    expect(summarizeErrorMessage('Validation failed')).toBe('Validation failed');
    expect(summarizeErrorMessage('a'.repeat(20), 10)).toBe('aaaaaaaaa…');
    expect(summarizeErrorMessage('   ')).toBe('بدون پیام');
  });

  it('explains a marketplace failure as an operational state, not a false success', () => {
    const explanation = humanFailureExplanation({
      id: '1',
      level: 'error',
      category: 'sync',
      source: 'digikala.stock-update',
      message: 'Validation failed',
      statusCode: 400,
      metadata: { errors: [['marketplace.stock.not.updated.zero']] },
      createdAt: '2026-09-29T12:00:00.000Z',
    } as never);

    expect(explanation).toContain('مقدار صفر را نپذیرفته');
    expect(explanation).not.toContain('موفق شد');
  });

  it('explains rejected marketplace responses as unverified operations', () => {
    const explanation = humanFailureExplanation({
      id: 'response-1',
      level: 'error',
      category: 'marketplace',
      source: 'marketplace.response',
      message: 'marketplace_response_failed',
      metadata: { response: [{ status: 'rejected', error: 'readback mismatch' }] },
      createdAt: '2026-09-29T12:00:00.000Z',
    } as never);
    expect(explanation).toContain('موفق محسوب نمی‌شود');
    expect(explanation).toContain('read-back');
  });

  it('does not crash when a legacy log row has no source', () => {
    expect(() =>
      humanFailureExplanation({
        id: 'legacy-1',
        level: 'error',
        category: 'system',
        message: 'unknown failure',
        createdAt: '2026-09-29T12:00:00.000Z',
      } as never),
    ).not.toThrow();
  });
});

describe('admin audit log presentation helpers', () => {
  it('uses Persian labels while leaving unknown technical fields readable', () => {
    expect(humanFieldLabel('priceAmount')).toBe('مبلغ قیمت');
    expect(humanFieldLabel('marketplace.stock')).toBe('marketplace stock');
  });

  it('describes before and after values without losing zero or false', () => {
    expect(describeChange({ field: 'quantity', before: 0, after: 2 })).toContain('از «۰» به «۲»');
    expect(formatValue(false)).toBe('خیر');
    expect(formatValue(null)).toBe('—');
  });
});
