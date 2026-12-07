import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const source = () =>
  readFile(
    path.join(process.cwd(), 'src/views/admin/catalog/variants/variant-inventory-editor.tsx'),
    'utf8',
  );

describe('variant inventory display contract', () => {
  it('shows explicit sellable, low-stock and out-of-stock states', async () => {
    const file = await source();
    expect(file).toContain('state.expectedAvailableQuantity');
    expect(file).toContain('<InventoryStatus');
    expect(file).toContain('threshold={lowStockThreshold}');
  });

  it('keeps the editable base quantity guarded by active reservations', async () => {
    const file = await source();
    expect(file).toContain('inputProps={{ min: state.reservedQuantity');
    expect(file).toContain('next < state.reservedQuantity');
    expect(file).toContain('setPendingQuantity(next)');
    expect(file).not.toContain('onCommit(next)');
    expect(file).toContain('onConfirm');
  });
});
