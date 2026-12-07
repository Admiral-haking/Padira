import mongoose, { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const productFindByIdMock = vi.fn();
const productFindMock = vi.fn();
const productFindOneAndUpdateMock = vi.fn();
const productExistsMock = vi.fn();
const wmsBalanceExistsMock = vi.fn();
const productTypeFindByIdMock = vi.fn();
const syncLinkedVariantMock = vi.fn();
const indexProductMock = vi.fn();

vi.mock('@/models/catalog/Product', () => ({
  default: {
    findById: productFindByIdMock,
    find: productFindMock,
    findOneAndUpdate: productFindOneAndUpdateMock,
    exists: productExistsMock,
  },
}));

vi.mock('@/models/catalog/ProductType', () => ({
  default: {
    findById: productTypeFindByIdMock,
  },
}));

vi.mock('@/models/wms/WmsInventoryBalance', () => ({
  default: {
    exists: wmsBalanceExistsMock,
  },
}));

vi.mock('@/models/catalog/Category', () => ({
  default: {
    countDocuments: vi.fn(),
    find: vi.fn(),
  },
}));

vi.mock('@/services/sync/service-stock', () => ({
  syncLinkedVariantToServices: syncLinkedVariantMock,
}));

vi.mock('@/services/search/searchIndex', () => ({
  indexProduct: indexProductMock,
  removeSearchDocument: vi.fn(),
}));

vi.mock('@/lib/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  TAGS: {
    PRODUCT: (slug: string) => `product:${slug}`,
    CATALOG: 'catalog',
    PRODUCT_LIST: 'product-list',
    CATEGORY_TREE: 'category-tree',
  },
}));

const PRODUCT_ID = new Types.ObjectId('507f1f77bcf86cd799439011');
const PRODUCT_TYPE_ID = new Types.ObjectId('507f1f77bcf86cd799439012');
const VARIANT_ID = new Types.ObjectId('507f1f77bcf86cd799439013');
const UNKNOWN_VARIANT_ID = new Types.ObjectId('507f1f77bcf86cd799439014');

type ProductPayloadVariant = {
  _id?: string;
  sku: string;
  barcode: string;
  attributeValues: Array<{ key: string; value: number }>;
  price: { model: 'fixed'; amount: number };
  inventory: {
    trackingUnit: 'unit';
    quantity: number;
    lowStockThreshold: number;
    baseQuantity: number;
    reservations: { site: number };
  };
};

function productPayload(quantity: number): {
  productTypeId: string;
  title: string;
  slug: string;
  attributeValues: never[];
  categories: never[];
  status: 'active';
  variants: ProductPayloadVariant[];
} {
  return {
    productTypeId: PRODUCT_TYPE_ID.toString(),
    title: 'محصول ویرایش‌شده',
    slug: 'edited-product',
    attributeValues: [],
    categories: [],
    status: 'active',
    variants: [
      {
        sku: 'SKU-1',
        barcode: 'BARCODE-1',
        attributeValues: [{ key: 'weightGrams', value: 1_000 }],
        price: { model: 'fixed', amount: 100_000 },
        inventory: {
          trackingUnit: 'unit',
          quantity,
          lowStockThreshold: 2,
          baseQuantity: 999,
          reservations: { site: 999 },
        },
      },
    ],
  };
}

function sessionLeanExec(value: unknown) {
  const query = {
    session: vi.fn(),
    lean: vi.fn(),
    exec: vi.fn().mockResolvedValue(value),
  };
  query.session.mockReturnValue(query);
  query.lean.mockReturnValue(query);
  return query;
}

describe('updateProduct inventory guard', () => {
  const session = {
    withTransaction: vi.fn(),
    endSession: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    session.withTransaction.mockImplementation(async (callback: () => Promise<unknown>) =>
      callback(),
    );
    session.endSession.mockResolvedValue(undefined);
    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as any);
    wmsBalanceExistsMock.mockReturnValue(sessionLeanExec(null));

    productTypeFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_TYPE_ID,
        version: 1,
        attributes: [],
      }),
    });
    productFindMock.mockReturnValue({
      lean: vi.fn().mockResolvedValue([]),
    });
  });

  it('merges protected inventory fields from the latest database document atomically', async () => {
    const initiallyRead = {
      _id: PRODUCT_ID,
      productTypeId: PRODUCT_TYPE_ID,
      title: 'محصول اولیه',
      slug: 'initial-product',
      showInCart: false,
      status: 'active',
      variants: [
        {
          _id: VARIANT_ID,
          sku: 'SKU-1',
          barcode: 'BARCODE-1',
          inventory: {
            baseQuantity: 10,
            quantity: 8,
            reservations: { site: 2 },
          },
        },
      ],
    };
    const updatedWithConcurrentInventory = {
      ...initiallyRead,
      slug: 'edited-product',
      categories: [],
      variants: [
        {
          ...initiallyRead.variants[0],
          inventory: {
            trackingUnit: 'unit',
            baseQuantity: 25,
            quantity: 17,
            lowStockThreshold: 2.5,
            reservations: { site: 3, digikala: 5 },
          },
        },
      ],
    };

    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue(initiallyRead),
    });
    productFindOneAndUpdateMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue(updatedWithConcurrentInventory),
    });

    const { updateProduct } = await import('@/services/catalog/productService');
    const result = await updateProduct(PRODUCT_ID.toString(), productPayload(8));

    expect(result?.variants[0].inventory).toEqual(
      updatedWithConcurrentInventory.variants[0].inventory,
    );
    expect(productFindOneAndUpdateMock).toHaveBeenCalledTimes(1);

    const [filter, pipeline] = productFindOneAndUpdateMock.mock.calls[0] as [
      Record<string, any>,
      Array<Record<string, any>>,
    ];
    const existingVariantBranch =
      pipeline[0].$set.variants.$map.in.$let.in.$cond[1].$let.in.$mergeObjects[1];

    expect(existingVariantBranch.inventory.$mergeObjects).toEqual([
      '$$existing.inventory',
      '$$next.inventory',
      {
        baseQuantity: '$$existing.inventory.baseQuantity',
        quantity: '$$existing.inventory.quantity',
        reservations: '$$existing.inventory.reservations',
      },
    ]);
    expect(pipeline[0].$set.variants.$map.input.$literal[0]._id).toEqual(VARIANT_ID);
    expect(JSON.stringify(filter.$expr)).toContain('inventory.reservations.digikala');
    expect(syncLinkedVariantMock).not.toHaveBeenCalled();
  });

  it('rejects quantity edits from the structural product form with a clear direction', async () => {
    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        slug: 'initial-product',
        showInCart: false,
        status: 'active',
        variants: [
          {
            _id: VARIANT_ID,
            sku: 'SKU-1',
            barcode: 'BARCODE-1',
            inventory: { baseQuantity: 10, quantity: 8, reservations: { site: 2 } },
          },
        ],
      }),
    });

    const { updateProduct } = await import('@/services/catalog/productService');

    await expect(updateProduct(PRODUCT_ID.toString(), productPayload(9))).rejects.toThrow(
      'صفحه مدیریت تنوع‌ها',
    );
    expect(productFindOneAndUpdateMock).not.toHaveBeenCalled();
  });

  it.each([
    { label: 'stocked', quantity: 8, baseQuantity: 10, reservations: { site: 2 } },
    { label: 'zero-stock', quantity: 0, baseQuantity: 0, reservations: { site: 0 } },
  ])(
    'preserves the same stable id when both SKU and barcode are renamed for a $label variant',
    async ({ quantity, baseQuantity, reservations }) => {
      const existingVariant = {
        _id: VARIANT_ID,
        sku: 'SKU-1',
        barcode: 'BARCODE-1',
        inventory: { baseQuantity, quantity, reservations },
      };
      const updated = {
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        title: 'محصول ویرایش‌شده',
        slug: 'edited-product',
        showInCart: false,
        status: 'active',
        categories: [],
        variants: [
          {
            ...existingVariant,
            sku: 'RENAMED-SKU',
            barcode: 'RENAMED-BARCODE',
          },
        ],
      };

      productFindByIdMock.mockReturnValue({
        exec: vi.fn().mockResolvedValue({
          ...updated,
          title: 'محصول اولیه',
          slug: 'initial-product',
          variants: [existingVariant],
        }),
      });
      productFindOneAndUpdateMock.mockReturnValue({
        exec: vi.fn().mockResolvedValue(updated),
      });

      const payload = productPayload(quantity);
      payload.variants[0]._id = VARIANT_ID.toString();
      payload.variants[0].sku = 'RENAMED-SKU';
      payload.variants[0].barcode = 'RENAMED-BARCODE';

      const { updateProduct } = await import('@/services/catalog/productService');
      const result = await updateProduct(PRODUCT_ID.toString(), payload);

      expect(result?.variants[0]._id).toEqual(VARIANT_ID);
      const [filter, pipeline] = productFindOneAndUpdateMock.mock.calls[0] as [
        Record<string, any>,
        Array<Record<string, any>>,
      ];
      expect(pipeline[0].$set.variants.$map.input.$literal[0]).toMatchObject({
        _id: VARIANT_ID,
        sku: 'RENAMED-SKU',
        barcode: 'RENAMED-BARCODE',
      });
      expect(JSON.stringify(filter.$expr)).toContain(VARIANT_ID.toString());
      expect(syncLinkedVariantMock).not.toHaveBeenCalled();
    },
  );

  it('rejects a valid but unknown or foreign variant id without identifier fallback', async () => {
    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        slug: 'initial-product',
        showInCart: false,
        status: 'active',
        variants: [
          {
            _id: VARIANT_ID,
            sku: 'SKU-1',
            barcode: 'BARCODE-1',
            inventory: { baseQuantity: 8, quantity: 8, reservations: { site: 0 } },
          },
        ],
      }),
    });
    const payload = productPayload(8);
    payload.variants[0]._id = UNKNOWN_VARIANT_ID.toString();

    const { updateProduct } = await import('@/services/catalog/productService');

    await expect(updateProduct(PRODUCT_ID.toString(), payload)).rejects.toThrow(
      'متعلق به محصول دیگری',
    );
    expect(productFindOneAndUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects a malformed fake variant id during validation', async () => {
    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        slug: 'initial-product',
        showInCart: false,
        status: 'active',
        variants: [],
      }),
    });
    const payload = productPayload(0);
    payload.variants[0]._id = 'fake-variant-id';

    const { updateProduct } = await import('@/services/catalog/productService');

    await expect(updateProduct(PRODUCT_ID.toString(), payload)).rejects.toThrow();
    expect(productFindOneAndUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects duplicate variant ids in one update payload', async () => {
    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        slug: 'initial-product',
        showInCart: false,
        status: 'active',
        variants: [
          {
            _id: VARIANT_ID,
            sku: 'SKU-1',
            barcode: 'BARCODE-1',
            inventory: { baseQuantity: 0, quantity: 0, reservations: { site: 0 } },
          },
        ],
      }),
    });
    const payload = productPayload(0);
    payload.variants[0]._id = VARIANT_ID.toString();
    payload.variants.push({
      ...payload.variants[0],
      _id: VARIANT_ID.toString(),
      sku: 'SKU-2',
      barcode: 'BARCODE-2',
      inventory: { ...payload.variants[0].inventory },
    });

    const { updateProduct } = await import('@/services/catalog/productService');

    await expect(updateProduct(PRODUCT_ID.toString(), payload)).rejects.toThrow('بیش از یک بار');
    expect(productFindOneAndUpdateMock).not.toHaveBeenCalled();
  });

  it('rejects client-supplied variant ids when creating a product', async () => {
    const payload = productPayload(0);
    payload.variants[0]._id = VARIANT_ID.toString();

    const { createProduct } = await import('@/services/catalog/productService');

    await expect(createProduct(payload)).rejects.toThrow('هنگام ایجاد محصول مجاز نیست');
  });

  it('keeps validated initial inventory for a newly-added variant', async () => {
    const { buildInventoryPreservingVariantsExpression } =
      await import('@/services/catalog/productService');

    const expression = buildInventoryPreservingVariantsExpression([
      {
        sku: 'NEW-SKU',
        attributeValues: [{ key: 'weightGrams', value: 500 }],
        price: { model: 'fixed', amount: 50_000 },
        inventory: { trackingUnit: 'kg', quantity: 1.25, lowStockThreshold: 0.5 },
        active: true,
      },
    ]);
    const literal = (expression as any).$map.input.$literal[0];

    expect(literal._id).toBeInstanceOf(Types.ObjectId);
    expect(literal.inventory).toEqual({
      trackingUnit: 'kg',
      quantity: 1.25,
      lowStockThreshold: 0.5,
      baseQuantity: 1.25,
      reservations: {
        site: 0,
        digikala: 0,
        snapp: 0,
        basalaam: 0,
      },
    });
  });

  it('atomically rejects removal when an omitted variant has stock or reservations', async () => {
    const protectedVariant = {
      _id: VARIANT_ID,
      sku: 'SKU-1',
      barcode: 'BARCODE-1',
      inventory: {
        trackingUnit: 'unit',
        baseQuantity: 5,
        quantity: 0,
        reservations: { site: 5 },
      },
    };
    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        slug: 'initial-product',
        showInCart: false,
        status: 'active',
        variants: [protectedVariant],
      }),
    });
    productFindOneAndUpdateMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue(null),
    });
    productExistsMock.mockReturnValue(sessionLeanExec(true));

    const payload = productPayload(1);
    payload.variants[0].sku = 'NEW-SKU';
    payload.variants[0].barcode = 'NEW-BARCODE';

    const { updateProduct } = await import('@/services/catalog/productService');

    await expect(updateProduct(PRODUCT_ID.toString(), payload)).rejects.toThrow(
      'امکان حذف واریانت دارای موجودی یا رزرو فعال وجود ندارد',
    );
    const [filter] = productFindOneAndUpdateMock.mock.calls[0] as [Record<string, any>];
    expect(JSON.stringify(filter.$expr)).toContain('inventory.baseQuantity');
    expect(JSON.stringify(filter.$expr)).toContain('inventory.reservations.site');
    expect(productExistsMock).toHaveBeenCalledWith({ _id: PRODUCT_ID.toString() });
  });

  it('atomically rejects removal when any WMS balance record references the variant', async () => {
    const removedVariant = {
      _id: VARIANT_ID,
      sku: 'SKU-1',
      barcode: 'BARCODE-1',
      inventory: {
        trackingUnit: 'unit',
        baseQuantity: 0,
        quantity: 0,
        reservations: { site: 0 },
      },
    };
    productFindByIdMock.mockReturnValue({
      exec: vi.fn().mockResolvedValue({
        _id: PRODUCT_ID,
        productTypeId: PRODUCT_TYPE_ID,
        slug: 'initial-product',
        showInCart: false,
        status: 'active',
        variants: [removedVariant],
      }),
    });
    const wmsQuery = sessionLeanExec({ _id: new Types.ObjectId(), status: 'blocked' });
    wmsBalanceExistsMock.mockReturnValue(wmsQuery);

    const payload = productPayload(0);
    payload.variants[0].sku = 'NEW-SKU';
    payload.variants[0].barcode = 'NEW-BARCODE';

    const { updateProduct } = await import('@/services/catalog/productService');

    await expect(updateProduct(PRODUCT_ID.toString(), payload)).rejects.toThrow('سابقه موجودی WMS');
    expect(wmsBalanceExistsMock).toHaveBeenCalledWith({
      variantId: { $in: [VARIANT_ID] },
    });
    expect(wmsQuery.session).toHaveBeenCalledWith(session);
    expect(productFindOneAndUpdateMock).not.toHaveBeenCalled();
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('builds a guard that treats a retained variant id as removable-safe', async () => {
    const { buildStockedVariantRemovalGuard } = await import('@/services/catalog/productService');
    const retained = new Types.ObjectId();
    const expression = buildStockedVariantRemovalGuard([retained]);
    const serialized = JSON.stringify(expression);

    expect(serialized).toContain('$literal');
    expect(serialized).toContain(retained.toString());
    expect(serialized).toContain('inventory.baseQuantity');
    expect(serialized).toContain('inventory.reservations.digikala');
    expect(serialized).toContain('inventory.reservations.snapp');
    expect(serialized).toContain('inventory.reservations.basalaam');
  });

  it('checks every ledger quantity when deciding whether a removed variant is stocked', async () => {
    const { buildStockedVariantRemovalGuard } = await import('@/services/catalog/productService');
    const expression = buildStockedVariantRemovalGuard([]);
    const serialized = JSON.stringify(expression);

    expect(serialized.match(/\$ifNull/g)?.length).toBeGreaterThanOrEqual(6);
    expect(serialized.match(/\$ne/g)?.length).toBeGreaterThanOrEqual(6);
    expect((expression as any).$eq?.[1]).toBe(0);
  });

  it('preserves current inventory fields during a structural variant update', async () => {
    const { buildInventoryPreservingVariantsExpression } =
      await import('@/services/catalog/productService');
    const existingId = new Types.ObjectId();
    const expression = buildInventoryPreservingVariantsExpression([
      {
        _id: existingId,
        sku: 'SKU-1',
        inventory: {
          quantity: 99,
          baseQuantity: 99,
          reservations: { site: 0, digikala: 0, snapp: 0, basalaam: 0 },
        },
      } as any,
    ]);
    const serialized = JSON.stringify(expression);

    expect(serialized).toContain('$$existing.inventory.baseQuantity');
    expect(serialized).toContain('$$existing.inventory.quantity');
    expect(serialized).toContain('$$existing.inventory.reservations');
    expect(serialized).toContain('$$existing.sitePrices');
  });
});
