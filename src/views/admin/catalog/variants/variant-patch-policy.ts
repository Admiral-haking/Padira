import { normalizeStock } from '@/lib/stock';

export type PreparedVariantPatch = {
  payload: Record<string, unknown>;
  quantityChanged: boolean;
  error?: string;
};

export function prepareVariantPatchPayload(
  input: Record<string, unknown>,
  currentBaseQuantity: unknown,
  holooMaxQuantity?: number,
): PreparedVariantPatch {
  const payload = { ...input };
  if (!Object.prototype.hasOwnProperty.call(payload, 'quantity')) {
    return { payload, quantityChanged: false };
  }

  const nextQuantity = normalizeStock(payload.quantity);
  const currentBase = normalizeStock(currentBaseQuantity);
  const quantityChanged = nextQuantity !== currentBase;

  if (!quantityChanged) {
    payload.syncStock = true;
    delete payload.quantity;
    return { payload, quantityChanged: false };
  }

  if (holooMaxQuantity !== undefined && Number(payload.quantity) > holooMaxQuantity) {
    return {
      payload,
      quantityChanged: true,
      error: `سقف موجودی برای این کالا ${holooMaxQuantity.toLocaleString('fa-IR')} عدد است.`,
    };
  }

  return { payload, quantityChanged: true };
}
