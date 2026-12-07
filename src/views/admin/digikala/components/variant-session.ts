export type ReservedVariantSession = {
  prefixSelected?: string;
  start?: number;
  reservedCodes?: Record<string, string>;
};

export function readReservedVariantSession(productId: number): ReservedVariantSession | null {
  try {
    const raw = sessionStorage.getItem(`dgk-reserved-codes:${productId}`);
    if (!raw) return null;
    const value = JSON.parse(raw) as ReservedVariantSession;
    return value && typeof value === 'object' ? value : null;
  } catch {
    return null;
  }
}

export function writeReservedVariantSession(
  productId: number,
  session: Required<Pick<ReservedVariantSession, 'prefixSelected' | 'start' | 'reservedCodes'>>,
) {
  try {
    sessionStorage.setItem(`dgk-reserved-codes:${productId}`, JSON.stringify(session));
  } catch {
    // Session storage is optional; the import flow remains usable without it.
  }
}
