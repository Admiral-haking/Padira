/**
 * Public, non-sensitive facts shared by the Torob store profile and the
 * storefront policy pages. This is content only; it must never enable a
 * payment, shipping, or marketplace integration.
 */

export const STORE_POLICY_ROUTES = {
  payment: '/payment',
  shipping: '/shipping',
  returns: '/returns',
} as const;

export const TOROB_STORE_PROFILE = {
  storeName: 'پادیرا شاپ',
  fixedShippingToman: 140_000,
  freeShippingAvailable: true,
  shippingMethods: ['پست'] as const,
  sameDayDeliveryCities: ['مشهد'] as const,
  sellsHeavyOrBulkyGoods: false,
  paymentMethods: ['ترب‌پی', 'اسنپ‌پی', 'دیجی‌پی', 'باجت', 'پرداخت مستقیم', 'ازکی‌وام'] as const,
  returnWindowDays: 7,
} as const;

export function buildTorobPolicyLinks(baseUrl = 'http://62.3.41.87') {
  const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
  return {
    payment: `${normalizedBaseUrl}${STORE_POLICY_ROUTES.payment}`,
    shipping: `${normalizedBaseUrl}${STORE_POLICY_ROUTES.shipping}`,
    returns: `${normalizedBaseUrl}${STORE_POLICY_ROUTES.returns}`,
  } as const;
}
