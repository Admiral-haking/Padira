import { createHash } from 'node:crypto';

type TransferVariantKeyInput = {
  supplier_code?: unknown;
  product_variant_id?: unknown;
  price?: unknown;
  stock?: unknown;
  active?: unknown;
};

export function buildDigikalaTransferRequestKey(
  targetVendorId: string,
  productId: string,
  variants: TransferVariantKeyInput[],
): string {
  const signature = variants.map((variant, index) => ({
    index,
    id: String(variant.product_variant_id ?? ''),
    supplier: String(variant.supplier_code ?? ''),
    price: Number(variant.price ?? 0),
    stock: Number(variant.stock ?? 0),
    active: variant.active === undefined ? null : Boolean(variant.active),
  }));
  const digest = createHash('sha256').update(JSON.stringify(signature)).digest('hex');
  return `site:digikala-transfer:${targetVendorId}:${productId}:${digest}`;
}
