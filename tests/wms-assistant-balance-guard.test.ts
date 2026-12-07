import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('WMS assistant balance mutation guard', () => {
  it('delegates balance deletion to the audited transactional service', () => {
    const source = readFileSync('src/app/api/admin/wms/assistant/route.ts', 'utf8');
    expect(source).toContain('deleteBalance({');
    expect(source).not.toContain('findByIdAndDelete');
    expect(source).toContain("source: 'api'");
  });
});
