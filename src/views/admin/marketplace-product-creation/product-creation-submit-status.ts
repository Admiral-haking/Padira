type UnknownRecord = Record<string, unknown>;

function isReadbackVerified(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const row = value as UnknownRecord;
  const readback = row.readback;
  return (
    row.readbackVerified === true ||
    (Boolean(readback) &&
      typeof readback === 'object' &&
      (readback as UnknownRecord).verified === true)
  );
}

function getVariantRows(value: UnknownRecord): unknown[] | null {
  for (const key of ['variantResults', 'variants', 'results']) {
    if (Array.isArray(value[key])) return value[key] as unknown[];
  }

  if (Array.isArray(value.destinations)) {
    const rows = value.destinations.flatMap((destination) => {
      if (!destination || typeof destination !== 'object') return [];
      const variants = (destination as UnknownRecord).variants;
      return Array.isArray(variants) ? variants : [];
    });
    if (rows.length) return rows;
  }

  return null;
}

/**
 * A submit success toast requires provider read-back evidence for every row.
 * HTTP 2xx, an operation id, or a provider status alone is never enough.
 */
export function hasVerifiedProductCreationReadback(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const result = value as UnknownRecord;
  if (isReadbackVerified(result)) return true;

  const rows = getVariantRows(result);
  return Boolean(rows?.length && rows.every(isReadbackVerified));
}

export function getProductCreationSubmitToast(
  value: unknown,
): { severity: 'success' | 'warning' | 'error'; message: string } | null {
  if (hasVerifiedProductCreationReadback(value)) {
    return { severity: 'success', message: 'ساخت محصول با read-back معتبر تأیید شد' };
  }

  const result = value && typeof value === 'object' ? (value as UnknownRecord) : {};
  const operation =
    result.operation && typeof result.operation === 'object'
      ? (result.operation as UnknownRecord)
      : {};
  const status = String(
    operation.status ?? result.businessStatus ?? result.status ?? '',
  ).toLowerCase();
  if (['failed', 'validation_failed', 'auth_failed'].includes(status)) {
    return { severity: 'error', message: 'ثبت محصول ناموفق بود؛ جزئیات خطا را بررسی کنید' };
  }

  return {
    severity: 'warning',
    message: 'پاسخ ثبت دریافت شد، اما read-back معتبر نیست؛ نتیجه قطعی محسوب نمی‌شود',
  };
}
