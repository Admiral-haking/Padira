import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('admin dialog responsive contract', () => {
  it('keeps dialog content scrollable and actions wrapping on mobile', async () => {
    const source = await readFile('src/layout/admin/admin-theme.tsx', 'utf8');
    expect(source).toContain("overflowY: 'auto'");
    expect(source).toContain('MuiDialogActions');
    expect(source).toContain("flex: '1 1 150px'");
    expect(source).toContain("borderRadius: '8px 8px 0 0'");
  });
});
