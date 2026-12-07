import { useCart } from '@/hooks/cart/useCart';
export { formatToman } from './cart-money';

export type PaymentGateway = 'zarinpal' | 'torob' | 'azkivam' | 'digipay' | 'snapppay' | 'bajetpay';

export const computeLocalEstimate = (lines: ReturnType<typeof useCart>['lines']) => {
  return lines.reduce(
    (acc, line) => {
      const quantity =
        line.priceModel === 'per_unit'
          ? Math.max(0, line.requestedQty ?? 0)
          : Math.max(0, Math.floor(line.qty ?? 0));
      const base = (line.unitPriceBase ?? 0) * quantity;
      const discount = (line.variantOfferAmount ?? 0) * quantity;
      acc.subtotal += base - discount;
      acc.discount += discount;
      return acc;
    },
    { subtotal: 0, discount: 0 },
  );
};

export const cloneState = <T>(value: T): T => {
  const structured = (globalThis as unknown as { structuredClone?: <V>(value: V) => V })
    .structuredClone;
  if (typeof structured === 'function') {
    return structured(value);
  }
  return JSON.parse(JSON.stringify(value)) as T;
};
