import { describe, expect, it } from 'vitest';
import {
  buildMarketplaceVariantPayload,
  validateMarketplaceVariantRows,
  type MarketplaceVariantDraft,
} from '../src/views/admin/marketplace-product-creation/product-creation-contract';

describe('marketplace product creation contract', () => {
  it('keeps seller code and normalizes structured color and size values', () => {
    const row: MarketplaceVariantDraft = {
      localVariantId: 'local-1',
      supplierCode: ' SITE-001 ',
      sku: 'SKU-001',
      price: '120000',
      stock: '3',
      active: true,
      colorId: '17',
      sizeId: '42',
      attributes: [{ id: 'material', value: 'چرم' }],
    };

    expect(buildMarketplaceVariantPayload(row)).toMatchObject({
      supplier_code: 'SITE-001',
      price: 120000,
      stock: 3,
      color_id: 17,
      size_id: 42,
      is_active: true,
      attributes: { material: 'چرم' },
    });
  });

  it('reports missing seller code, price and required theme values per row', () => {
    const rows: MarketplaceVariantDraft[] = [
      {
        localVariantId: 'local-1',
        supplierCode: '',
        sku: 'SKU-001',
        price: '0',
        stock: '1',
        active: true,
        colorId: '',
        sizeId: '',
        attributes: [],
      },
    ];

    expect(validateMarketplaceVariantRows(rows, 'colored')).toEqual([
      {
        row: 0,
        issues: ['supplier_code', 'price', 'color'],
      },
    ]);
  });
});
