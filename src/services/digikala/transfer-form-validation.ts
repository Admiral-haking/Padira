import { normalizeDigikalaSellerCode } from './supplier-code';

export type DigikalaPackageDimensions = {
  weight?: unknown;
  width?: unknown;
  length?: unknown;
  height?: unknown;
};

const packageDimensionKeys = ['weight', 'width', 'length', 'height'] as const;

function normalizeLocalizedDecimal(value: unknown): number | undefined {
  if (value == null || String(value).trim() === '') return undefined;
  const normalized = String(value)
    .normalize('NFKC')
    .replace(/[۰-۹٠-٩]/g, (digit) => {
      const persian = '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit);
      if (persian >= 0) return String(persian);
      const arabic = '٠١٢٣٤٥٦٧٨٩'.indexOf(digit);
      return arabic >= 0 ? String(arabic) : digit;
    })
    .replace(/٫/g, '.')
    .replace(/,/g, '.')
    .trim();
  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
}

export function normalizeDigikalaPackageDimensions(
  value: DigikalaPackageDimensions | null | undefined,
): Record<(typeof packageDimensionKeys)[number], number | undefined> {
  const source = value ?? {};
  return Object.fromEntries(
    packageDimensionKeys.map((key) => [key, normalizeLocalizedDecimal(source[key])]),
  ) as Record<(typeof packageDimensionKeys)[number], number | undefined>;
}

export function validateDigikalaPackageDimensions(
  value: DigikalaPackageDimensions | null | undefined,
  required: boolean,
): string[] {
  if (!required && !value) return [];
  const normalized = normalizeDigikalaPackageDimensions(value);
  return packageDimensionKeys.flatMap((key) => {
    const number = normalized[key];
    return number !== undefined && number > 0 ? [] : [`package_${key} باید عدد مثبت داشته باشد`];
  });
}

export type TransferFormRow = {
  product_variant_id: number;
  price: string;
  stock: string;
  seller_code: string;
  color_id?: unknown;
  size_id?: unknown;
};

export type TransferFormRowErrors = Partial<
  Record<'product_variant_id' | 'price' | 'stock' | 'seller_code' | 'color_id' | 'size_id', string>
>;

export function validateDigikalaTransferRows(
  rows: TransferFormRow[],
  options: { variantTheme?: string } = {},
) {
  const errors: Record<string, TransferFormRowErrors> = {};
  const sellerCodes = new Set<string>();

  for (const row of rows) {
    const key = String(row.product_variant_id);
    const rowErrors: TransferFormRowErrors = {};
    const variantId = Number(row.product_variant_id);
    const price = Number(row.price);
    const stock = Number(row.stock);
    const sellerCode = normalizeDigikalaSellerCode(row.seller_code);

    if (!Number.isInteger(variantId) || variantId <= 0)
      rowErrors.product_variant_id = 'شناسه واریانت معتبر نیست';
    if (!Number.isInteger(price) || price <= 0)
      rowErrors.price = 'قیمت باید عدد صحیح بزرگ‌تر از صفر باشد';
    if (!Number.isInteger(stock) || stock < 0)
      rowErrors.stock = 'موجودی باید عدد صحیح صفر یا بیشتر باشد';
    if (!sellerCode) rowErrors.seller_code = 'کد فروشنده مقصد الزامی است';
    else if (sellerCodes.has(sellerCode)) rowErrors.seller_code = 'کد فروشنده تکراری است';
    else sellerCodes.add(sellerCode);
    if (options.variantTheme === 'colored' && !(Number(row.color_id) > 0))
      rowErrors.color_id = 'شناسهٔ واقعی رنگ مقصد را وارد کنید';
    if (options.variantTheme === 'sized' && !(Number(row.size_id) > 0))
      rowErrors.size_id = 'شناسهٔ واقعی سایز مقصد را وارد کنید';

    if (Object.keys(rowErrors).length) errors[key] = rowErrors;
  }

  return {
    valid: rows.length > 0 && Object.keys(errors).length === 0,
    errors,
    summary: rows.length ? '' : 'حداقل یک واریانت برای انتقال لازم است',
  };
}
