export type TransferUiResult = {
  ok?: boolean;
  outcome?: string;
  jobStatus?: string;
  status?: number;
  code?: string;
  safeToRetry?: boolean;
  created?: string;
  readback?: { verified?: boolean };
};

export type TransferUiSummary = {
  total: number;
  verified: number;
  pending: number;
  active: number;
  failed: number;
  blocked: number;
  mismatched: number;
  status:
    | 'verified'
    | 'partial'
    | 'pending_reconciliation'
    | 'failed'
    | 'needs_input'
    | 'running'
    | 'queued';
};

const ACTIVE = new Set(['queued', 'accepted', 'running']);

export function getTransferRowStatus(
  status: unknown,
): 'pending' | 'running' | 'done' | 'partial' | 'pending_reconciliation' | 'error' {
  switch (String(status ?? '').toLowerCase()) {
    case 'queued':
    case 'accepted':
      return 'pending';
    case 'running':
    case 'assigning_product':
    case 'creating_variants':
    case 'reading_back':
      return 'running';
    case 'succeeded':
      return 'done';
    case 'partial':
      return 'partial';
    case 'pending_reconciliation':
    case 'timeout_unknown':
      return 'pending_reconciliation';
    case 'failed':
    case 'cancelled':
      return 'error';
    default:
      return 'running';
  }
}

export function getTransferVariantKey(input: {
  productId: string | number;
  targetVendor: string;
  product_variant_id?: string | number;
  supplier_code?: string;
}): string {
  return [
    String(input.productId).trim(),
    String(input.targetVendor).trim(),
    String(input.product_variant_id ?? '').trim() || 'unknown-variant',
    String(input.supplier_code ?? '').trim() || 'unknown-supplier',
  ].join(':');
}

export function isTransferRetryable(item: TransferUiResult): boolean {
  if (item.safeToRetry !== true) return false;
  if (item.outcome === 'pending_reconciliation') return true;
  if (item.outcome !== 'failed') return false;
  return !['VALIDATION', 'AUTH', 'AUTHORIZATION', 'MAPPING', 'TRANSFER_INPUT_REQUIRED'].includes(
    String(item.code ?? '').toUpperCase(),
  );
}

export function summarizeTransferResults(items: TransferUiResult[]): TransferUiSummary {
  const verified = items.filter(
    (item) =>
      item.readback?.verified === true &&
      (item.ok === true || item.outcome === 'verified' || item.created === 'already_exists'),
  ).length;
  const pending = items.filter((item) => item.outcome === 'pending_reconciliation').length;
  const active = items.filter((item) => ACTIVE.has(String(item.jobStatus))).length;
  const mismatched = items.filter(
    (item) => item.outcome === 'readback_mismatch' || item.created === 'readback_mismatch',
  ).length;
  const blocked = items.filter((item) => item.outcome === 'blocked').length;
  const failed = Math.max(0, items.length - verified - pending - active - mismatched - blocked);
  const status =
    active > 0
      ? failed > 0 || pending > 0 || blocked > 0 || mismatched > 0
        ? 'partial'
        : 'running'
      : verified === items.length && items.length > 0
        ? 'verified'
        : blocked > 0 && failed === 0 && pending === 0 && active === 0
          ? 'needs_input'
          : pending > 0 && failed === 0 && verified === 0
            ? 'pending_reconciliation'
            : failed > 0 && verified === 0 && pending === 0
              ? 'failed'
              : 'partial';
  return { total: items.length, verified, pending, active, failed, blocked, mismatched, status };
}

export function getTransferFieldSourceLabel(source: unknown): string {
  if (source === 'deepseek_inferred') return 'DeepSeek';
  if (source === 'digikala_source') return 'دیجی‌کالا مبدأ';
  return 'نیازمند بررسی';
}
