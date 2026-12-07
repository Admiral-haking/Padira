import type { PaymentGateway } from './cart-summary-helpers';

export type PaymentGatewayBrand = { label: string; mark: string; color: string; tint: string };

const GATEWAY_BRANDS: Record<PaymentGateway, PaymentGatewayBrand> = {
  azkivam: { label: 'ازکی‌وام', mark: 'از', color: '#0f766e', tint: '#ccfbf1' },
  digipay: { label: 'دیجی‌پی', mark: 'دی', color: '#2563eb', tint: '#dbeafe' },
  snapppay: { label: 'اسنپ‌پی', mark: 'اس', color: '#16a34a', tint: '#dcfce7' },
  torob: { label: 'ترب‌پی', mark: 'ت', color: '#ea580c', tint: '#ffedd5' },
  zarinpal: { label: 'زرین‌پال', mark: 'زر', color: '#a52a2a', tint: '#fbeaea' },
  bajetpay: { label: 'باجت‌پی', mark: 'باج', color: '#7c3aed', tint: '#ede9fe' },
};

export function getPaymentGatewayBrand(gateway: PaymentGateway): PaymentGatewayBrand {
  return GATEWAY_BRANDS[gateway];
}
