import { describe, expect, it } from 'vitest';

import { normalizeIranianPhone, resolveUserId } from '@/views/admin/users/user-form-utils';

describe('admin user phone edit contract', () => {
  it('normalizes Persian digits and international Iranian mobile input to one stored form', () => {
    expect(normalizeIranianPhone('۰۹۱۲۱۲۳۴۵۶۷')).toBe('09121234567');
    expect(normalizeIranianPhone('+989121234567')).toBe('09121234567');
    expect(normalizeIranianPhone('00989121234567')).toBe('09121234567');
  });

  it('uses either serialized id or Mongo _id when opening an edit form', () => {
    expect(resolveUserId({ id: 'id-value', _id: 'mongo-value' })).toBe('id-value');
    expect(resolveUserId({ _id: 'mongo-value' })).toBe('mongo-value');
  });
});
