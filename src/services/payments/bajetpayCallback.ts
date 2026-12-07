export type BajetPayCallbackStatus = 'success' | 'canceled' | 'unknown';

const SUCCESS_STATUSES = new Set(['true', '1', 'success', 'successful', 'ok', 'paid', 'verified']);
const CANCELED_STATUSES = new Set([
  'false',
  '0',
  'cancel',
  'canceled',
  'cancelled',
  'failed',
  'failure',
  'reject',
  'rejected',
  'aborted',
]);

/**
 * BajetPay returns status=false when the customer cancels on the gateway.
 * Unknown/missing values deliberately stay unknown so a replay without a
 * provider status can still use the normal read-back verification path.
 */
export function normalizeBajetPayCallbackStatus(value: unknown): BajetPayCallbackStatus {
  if (typeof value === 'boolean') return value ? 'success' : 'canceled';
  const normalized = String(value ?? '')
    .trim()
    .toLowerCase();
  if (!normalized) return 'unknown';
  if (SUCCESS_STATUSES.has(normalized)) return 'success';
  if (CANCELED_STATUSES.has(normalized)) return 'canceled';
  return 'unknown';
}
