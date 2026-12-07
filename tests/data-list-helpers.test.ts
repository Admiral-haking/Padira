import { describe, expect, it } from 'vitest';
import { dataColumnWidth, getSelectionRangeIds } from '@/components/admin/data-list-helpers';

describe('admin data list helpers', () => {
  it('uses the title/default width contract', () => {
    expect(dataColumnWidth({ role: 'title' })).toBe(260);
    expect(dataColumnWidth({ role: 'default' })).toBe(128);
    expect(dataColumnWidth({ role: 'default', width: '20%' })).toBe('20%');
  });

  it('returns the inclusive visible range for shift selection', () => {
    const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
    expect(getSelectionRangeIds(rows, 1, 3, (row) => row.id)).toEqual(['b', 'c', 'd']);
  });
});
