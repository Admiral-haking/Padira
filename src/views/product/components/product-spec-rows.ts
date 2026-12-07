export type PublicProductSpecRow = {
  key: string;
  label: string;
  value: string;
};

export type PublicProductSpecGroup = {
  key: 'product' | 'variant' | 'purchase';
  title: string;
  rows: PublicProductSpecRow[];
};

export type PublicProductSpecInput = {
  productTypeName?: string;
  categoryName?: string;
  brand?: string;
  guarantee?: string;
  productAttributes?: PublicProductSpecRow[];
  variantAttributes?: PublicProductSpecRow[];
  sku?: string;
  barcode?: string;
  priceModel?: 'fixed' | 'per_unit';
  unitOfMeasure?: string;
  inventoryTrackingUnit?: string;
  inventoryQuantity?: number;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
};

const UNIT_LABELS: Record<string, string> = {
  unit: 'عدد',
  pair: 'جفت',
  kg: 'کیلوگرم',
  g: 'گرم',
  lb: 'پوند',
  oz: 'اونس',
  l: 'لیتر',
  ml: 'میلی‌لیتر',
};

function clean(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text || undefined;
}

function formatNumber(value: number): string {
  return Number.isFinite(value) ? value.toLocaleString('fa-IR') : '';
}

function dedupeRows(rows: PublicProductSpecRow[]): PublicProductSpecRow[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.key}:${row.value}`;
    if (!row.value || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildPublicProductSpecGroups(
  input: PublicProductSpecInput,
): PublicProductSpecGroup[] {
  const productRows = dedupeRows(
    [
      input.productTypeName
        ? { key: 'productType', label: 'نوع محصول', value: input.productTypeName }
        : undefined,
      input.categoryName
        ? { key: 'category', label: 'دسته‌بندی', value: input.categoryName }
        : undefined,
      input.brand ? { key: 'brand', label: 'برند', value: input.brand } : undefined,
      ...(input.productAttributes ?? []),
      input.guarantee ? { key: 'guarantee', label: 'گارانتی', value: input.guarantee } : undefined,
    ].filter((row): row is PublicProductSpecRow => Boolean(row)),
  );

  const variantRows = dedupeRows(
    [
      ...(input.variantAttributes ?? []),
      input.sku ? { key: 'sku', label: 'کد کالا', value: input.sku } : undefined,
      input.barcode ? { key: 'barcode', label: 'بارکد', value: input.barcode } : undefined,
    ].filter((row): row is PublicProductSpecRow => Boolean(row)),
  );

  const unit = clean(input.unitOfMeasure ?? input.inventoryTrackingUnit);
  const purchaseRows = dedupeRows(
    [
      input.priceModel
        ? {
            key: 'priceModel',
            label: 'مدل قیمت',
            value: input.priceModel === 'per_unit' ? 'بر اساس واحد' : 'قیمت ثابت',
          }
        : undefined,
      unit ? { key: 'unit', label: 'واحد فروش', value: UNIT_LABELS[unit] ?? unit } : undefined,
      typeof input.inventoryQuantity === 'number'
        ? {
            key: 'inventoryQuantity',
            label: 'موجودی قابل فروش',
            value: formatNumber(Math.max(0, Math.floor(input.inventoryQuantity))),
          }
        : undefined,
      typeof input.minimumOrderQuantity === 'number'
        ? {
            key: 'minimumOrderQuantity',
            label: 'حداقل سفارش',
            value: formatNumber(input.minimumOrderQuantity),
          }
        : undefined,
      typeof input.maximumOrderQuantity === 'number'
        ? {
            key: 'maximumOrderQuantity',
            label: 'حداکثر سفارش',
            value: formatNumber(input.maximumOrderQuantity),
          }
        : undefined,
    ].filter((row): row is PublicProductSpecRow => Boolean(row)),
  );

  const groups: PublicProductSpecGroup[] = [
    { key: 'product', title: 'اطلاعات کالا', rows: productRows },
    { key: 'variant', title: 'مشخصات تنوع انتخاب‌شده', rows: variantRows },
    { key: 'purchase', title: 'اطلاعات خرید', rows: purchaseRows },
  ];

  return groups.filter((group) => group.rows.length > 0);
}
