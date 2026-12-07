export type AdminAlertSeverity =
  | 'success'
  | 'info'
  | 'warning'
  | 'error'
  | 'pending'
  | 'reconciliation';
export type AdminAlertCategory =
  | 'transfer'
  | 'readback'
  | 'reconciliation'
  | 'validation'
  | 'auth'
  | 'network'
  | 'inventory'
  | 'order'
  | 'payment'
  | 'system';

export type AdminAlert = {
  id: string;
  fingerprint?: string;
  severity: AdminAlertSeverity;
  category: AdminAlertCategory;
  title: string;
  message: string;
  action?: {
    label: string;
    href?: string;
    operation?: 'reconcile' | 'retry' | 'view_logs' | 'dismiss';
  };
  operationId?: string;
  jobId?: string;
  persistent: boolean;
  createdAt: string;
  details?: Record<string, unknown>;
  read?: boolean;
};

const PERSISTENT = new Set([
  'error',
  'warning',
  'pending_reconciliation',
  'timeout_unknown',
  'readback_mismatch',
  'ambiguous',
]);

export function transferAlert(input: {
  id: string;
  status?: string;
  message: string;
  operationId?: string;
  jobId?: string;
  fingerprint?: string;
  details?: Record<string, unknown>;
}): AdminAlert {
  const status = String(input.status ?? 'failed');
  const verified =
    status === 'verified' ||
    (status === 'already_exists' && input.details?.readbackVerified === true);
  const pending = PERSISTENT.has(status) && !['failed', 'readback_mismatch'].includes(status);
  const severity: AdminAlertSeverity = verified
    ? 'success'
    : pending
      ? 'pending'
      : status === 'partial' || status === 'readback_mismatch' || status === 'ambiguous'
        ? 'warning'
        : 'error';
  return {
    id: input.id,
    fingerprint: input.fingerprint,
    severity,
    category: status.includes('readback')
      ? 'readback'
      : status.includes('reconcil') || status === 'timeout_unknown'
        ? 'reconciliation'
        : 'transfer',
    title: verified
      ? 'انتقال تأیید شد'
      : status === 'timeout_unknown'
        ? 'نتیجه انتقال قطعی نیست'
        : status === 'pending_reconciliation'
          ? 'نیازمند بررسی مجدد'
          : status === 'readback_mismatch'
            ? 'مغایرت با مقصد'
            : status === 'partial'
              ? 'انتقال ناقص بود'
              : 'انتقال ناموفق بود',
    message: verified ? 'قیمت، موجودی و وضعیت با خواندن مجدد مقصد تأیید شد.' : input.message,
    action:
      !verified && (pending || status === 'readback_mismatch')
        ? { label: 'بررسی مجدد', operation: 'reconcile' }
        : undefined,
    operationId: input.operationId,
    jobId: input.jobId,
    persistent: !verified && (pending || status === 'readback_mismatch' || status === 'failed'),
    createdAt: new Date().toISOString(),
    details: input.details,
  };
}

export function dedupeAlerts(alerts: AdminAlert[]): AdminAlert[] {
  const seen = new Set<string>();
  return alerts.filter((alert) => {
    const details = alert.details ?? {};
    const identity = [
      details.productId ?? details.product_id,
      details.variantId ?? details.product_variant_id,
      details.targetVendor ?? details.vendorId,
    ]
      .filter((value) => value !== undefined && value !== null && String(value).trim())
      .map((value) => String(value).trim())
      .join(':');
    const key =
      alert.fingerprint ||
      [
        alert.category,
        alert.severity,
        alert.title,
        alert.message,
        alert.operationId ?? alert.jobId ?? 'no-operation',
        identity || 'no-identity',
      ].join(':');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const EVENT_NAME = 'admin-alert-published';
const STORAGE_KEY = 'admin-alert-history-v1';
const SECRET_KEYS = /token|secret|password|api[-_]?key|authority|cookie|authorization/i;

export function redactAlertDetails(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactAlertDetails);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      SECRET_KEYS.test(key) ? '[REDACTED]' : redactAlertDetails(item),
    ]),
  );
}

export function normalizeAdminAlert(alert: AdminAlert): AdminAlert {
  const safe = {
    ...alert,
    details: redactAlertDetails(alert.details) as Record<string, unknown> | undefined,
  };
  const operational = ['transfer', 'readback', 'reconciliation', 'inventory'].includes(
    safe.category,
  );
  const readback = safe.details?.readback;
  const readbackVerified =
    safe.details?.readbackVerified === true ||
    (typeof readback === 'object' &&
      readback !== null &&
      (readback as { verified?: unknown }).verified === true);
  if (operational && safe.severity === 'success' && !readbackVerified) {
    return { ...safe, severity: 'warning', title: 'تأیید کامل انجام نشد', persistent: true };
  }
  return safe;
}

export function publishAdminAlert(alert: AdminAlert): void {
  if (typeof window === 'undefined') return;
  const normalized = normalizeAdminAlert(alert);
  window.dispatchEvent(new CustomEvent<AdminAlert>(EVENT_NAME, { detail: normalized }));
}

export function adminAlertEventName(): string {
  return EVENT_NAME;
}

export function adminAlertStorageKey(): string {
  return STORAGE_KEY;
}
