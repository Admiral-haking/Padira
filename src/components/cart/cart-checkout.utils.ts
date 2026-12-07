import type { CartAddress } from '@/hooks/cart/useCart';

export function summarizeAddress(address?: CartAddress | null) {
  return address ? [address.state, address.city, address.address].filter(Boolean).join('، ') : '';
}

export function hasCompleteAddress(address?: CartAddress | null) {
  return Boolean(
    address?.fname?.trim() &&
    address.lname?.trim() &&
    address.phone?.trim() &&
    address.state?.trim() &&
    address.city?.trim() &&
    address.address?.trim() &&
    address.postalCode?.trim(),
  );
}

export function summarizeShipping(
  hasTransportSelection: boolean,
  paymentMethod?: 'online' | 'on_delivery' | null,
) {
  if (!hasTransportSelection) return 'روش ارسال انتخاب نشده است.';
  return paymentMethod === 'on_delivery'
    ? 'روش ارسال انتخاب شده؛ هزینه ارسال هنگام تحویل پرداخت می‌شود.'
    : 'روش ارسال انتخاب شده؛ هزینه ارسال همراه سفارش پرداخت می‌شود.';
}
