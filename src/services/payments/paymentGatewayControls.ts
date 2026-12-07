import type { PaymentGateway } from '@/services/payments/paymentTypes';
import { getSiteConfig, updateSiteConfig } from '@/services/settings/settingsService';

export type PaymentGatewayControl = {
  gateway: PaymentGateway;
  label: string;
  configured: boolean;
  visible: boolean;
  enabled: boolean;
};

export type PaymentGatewayControlMap = Partial<
  Record<PaymentGateway, { visible?: boolean; enabled?: boolean }>
>;

export const PAYMENT_GATEWAY_META: Array<{ gateway: PaymentGateway; label: string }> = [
  { gateway: 'zarinpal', label: 'زرین پال' },
  { gateway: 'torob', label: 'ترب پی' },
  { gateway: 'digipay', label: 'دیجی پی' },
  { gateway: 'azkivam', label: 'ازکی وام' },
  { gateway: 'snapppay', label: 'اسنپ پی' },
  { gateway: 'bajetpay', label: 'باجت پی' },
];

const PAYMENT_GATEWAY_IDS = new Set(PAYMENT_GATEWAY_META.map((item) => item.gateway));

export function isPaymentGateway(value: string): value is PaymentGateway {
  return PAYMENT_GATEWAY_IDS.has(value as PaymentGateway);
}

export function isGatewayConfigured(gateway: PaymentGateway): boolean {
  if (gateway === 'zarinpal') return Boolean(process.env.ZARINPAL_MERCHANT_ID?.trim());
  if (gateway === 'torob') {
    return Boolean(
      process.env.TOROBPAY_CLIENT_ID?.trim() &&
      process.env.TOROBPAY_CLIENT_SECRET?.trim() &&
      process.env.TOROBPAY_USERNAME?.trim() &&
      process.env.TOROBPAY_PASSWORD?.trim(),
    );
  }
  if (gateway === 'digipay') {
    return Boolean(
      process.env.DIGIPAY_CLIENT_ID?.trim() &&
      process.env.DIGIPAY_CLIENT_SECRET?.trim() &&
      process.env.DIGIPAY_USERNAME?.trim() &&
      process.env.DIGIPAY_PASSWORD?.trim(),
    );
  }
  if (gateway === 'azkivam') {
    return Boolean(
      process.env.AZKIVAM_MERCHANT_ID?.trim() &&
      process.env.AZKIVAM_USERNAME?.trim() &&
      process.env.AZKIVAM_PASSWORD?.trim() &&
      process.env.AZKIVAM_API_KEY?.trim(),
    );
  }
  if (gateway === 'snapppay') {
    return Boolean(
      process.env.SNAPPPAY_CLIENT_ID?.trim() &&
      process.env.SNAPPPAY_CLIENT_SECRET?.trim() &&
      process.env.SNAPPPAY_USERNAME?.trim() &&
      process.env.SNAPPPAY_PASSWORD?.trim(),
    );
  }
  if (gateway === 'bajetpay') {
    return Boolean(
      process.env.BAJETPAY_TERMINAL_ID?.trim() &&
      process.env.BAJETPAY_USERNAME?.trim() &&
      process.env.BAJETPAY_PASSWORD?.trim(),
    );
  }
  return false;
}

function normalizeControlMap(value: unknown): PaymentGatewayControlMap {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  return PAYMENT_GATEWAY_META.reduce<PaymentGatewayControlMap>((acc, item) => {
    const control = raw[item.gateway];
    if (!control || typeof control !== 'object' || Array.isArray(control)) return acc;
    const record = control as Record<string, unknown>;
    acc[item.gateway] = {
      visible: typeof record.visible === 'boolean' ? record.visible : undefined,
      enabled: typeof record.enabled === 'boolean' ? record.enabled : undefined,
    };
    return acc;
  }, {});
}

export async function getPaymentGatewayControls(): Promise<PaymentGatewayControl[]> {
  const config = await getSiteConfig();
  const values = (config?.values ?? {}) as Record<string, unknown>;
  const controlMap = normalizeControlMap(values.paymentGateways);
  return PAYMENT_GATEWAY_META.map((item) => {
    const configured = isGatewayConfigured(item.gateway);
    const control = controlMap[item.gateway];
    return {
      ...item,
      configured,
      visible: control?.visible ?? configured,
      enabled: control?.enabled ?? configured,
    };
  });
}

export async function getVisiblePaymentGateways(): Promise<PaymentGateway[]> {
  const controls = await getPaymentGatewayControls();
  return controls
    .filter((control) => control.configured && control.visible && control.enabled)
    .map((control) => control.gateway);
}

export async function isPaymentGatewayEnabled(gateway: PaymentGateway): Promise<boolean> {
  const controls = await getPaymentGatewayControls();
  return controls.some(
    (control) =>
      control.gateway === gateway && control.configured && control.visible && control.enabled,
  );
}

export async function updatePaymentGatewayControls(nextControls: PaymentGatewayControlMap) {
  const config = await getSiteConfig();
  const values = { ...((config?.values ?? {}) as Record<string, unknown>) };
  values.paymentGateways = normalizeControlMap(nextControls);
  return updateSiteConfig({ values });
}
