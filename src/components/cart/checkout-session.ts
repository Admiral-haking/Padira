export const CHECKOUT_STEP_STORAGE_KEY = 'rova.checkout.active-step';
export const CHECKOUT_GATEWAY_STORAGE_KEY = 'rova.checkout.gateway';

export function clearCheckoutSession(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(CHECKOUT_STEP_STORAGE_KEY);
  window.sessionStorage.removeItem(CHECKOUT_GATEWAY_STORAGE_KEY);
}
