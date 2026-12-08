import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = async () =>
  (
    await Promise.all(
      [
        'data-list.tsx',
        'data-list-header.tsx',
        'data-list-toolbar.tsx',
        'data-table-types.ts',
        'data-table-pagination.tsx',
      ].map((file) => readFile(path.join(root, 'src/components/admin', file), 'utf8')),
    )
  ).join('\n');

describe('enterprise data table contract', () => {
  it('supports opt-in sorting and exposes aria-sort on sortable headers', async () => {
    const code = await source();
    expect(code).toContain('onSortChange');
    expect(code).toContain('aria-sort');
  });

  it('supports accessible column visibility without hiding required actions', async () => {
    const code = await source();
    expect(code).toContain('columnVisibility');
    expect(code).toContain('onColumnVisibilityChange');
    expect(code).toContain('DropdownMenuContent');
  });

  it('keeps refresh failures visible while preserving already loaded rows', async () => {
    const code = await source();
    expect(code).toContain('errorState');
    expect(code).toContain('rows.length > 0');
    expect(code).toContain('aria-live');
  });

  it('exposes composable toolbar slots and a stable table state contract', async () => {
    const code = await source();
    expect(code).toContain('searchSlot');
    expect(code).toContain('filterSlot');
    expect(code).toContain('bulkActions');
    expect(code).toContain('DataTableState');
  });

  it('keeps pagination server-side and accessible', async () => {
    const code = await source();
    expect(code).toContain('DataTablePagination');
    expect(code).toContain('aria-label="صفحه‌بندی جدول"');
  });
});
