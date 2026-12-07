import { describe, expect, it } from 'vitest';
import { extractPackageProducts } from '@/views/admin/digikala/components/packages-spec.package-details-dialog-controller';

describe('Digikala package product extraction', () => {
  it('reads package_products nested inside the object-shaped items envelope', () => {
    const products = extractPackageProducts({
      items: {
        package_products: [
          { package_item_id: 1, dkp: 21774956, supplier_code: '001-000285' },
          { package_item_id: 2, dkpc: 83652983, supplier_code: '004-000002' },
        ],
      },
      meta_data: { package_id: 35449213 },
    });

    expect(products).toHaveLength(2);
    expect(products.map((product) => product.supplier_code)).toEqual(['001-000285', '004-000002']);
  });

  it('reads products through the complete proxy envelope', () => {
    expect(
      extractPackageProducts({
        status: 200,
        data: { status: 'ok', data: { items: { package_products: [{ dkp: 9 }] } } },
      }),
    ).toEqual([{ dkp: 9 }]);
  });
});
