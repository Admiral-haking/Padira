/** Errors where repeating an idempotent transfer is safe and useful. */
export function isRetryableTransferError(value: unknown): boolean {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const text = [
    value instanceof Error ? value.message : '',
    typeof value === 'string' ? value : '',
    record.code,
    record.error,
    record.message,
    record.status,
    record.statusCode,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // Auth and validation failures are deterministic. DNS flaps, timeouts, rate
  // limits and upstream 5xx responses are retry candidates, but their result
  // still requires durable-job reconciliation/read-back before success.
  if (
    /unauthorized|forbidden|validation|invalid_request|seller_code_missing|variant_photo/.test(text)
  ) {
    return false;
  }
  return /timeout|timed out|etimedout|econnreset|eai_again|enotfound|network|fetch failed|socket|abort(?:ed)?|\b408\b|\b425\b|\b429\b|\b5\d\d\b/.test(
    text,
  );
}
