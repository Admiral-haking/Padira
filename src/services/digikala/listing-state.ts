/**
 * Errors returned by Digikala when a seller variant cannot be sold are
 * deterministic. They must not enter the transient retry path: retrying the
 * same PATCH/PUT only creates an endless outbox loop and more 400s.
 */
export const DGK_SALES_LOCKED_OR_INACTIVE_CODE = 'digikala_sales_locked_or_inactive';
export const DGK_SALES_LOCKED_OR_INACTIVE_MESSAGE =
  'دیجی‌کالا اعلام کرد فروش این تنوع در پنل فروشنده قفل یا غیرفعال است.';

type ErrorLike = {
  status?: unknown;
  code?: unknown;
  data?: unknown;
  message?: unknown;
  response?: { status?: unknown; data?: unknown };
};

function statusOf(error: unknown): number {
  const value = error as ErrorLike;
  const status = Number(value?.status ?? value?.response?.status);
  return Number.isFinite(status) ? status : 0;
}

function normalizeProviderText(value: unknown): string {
  let text = '';
  try {
    text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  } catch {
    text = String(value ?? '');
  }
  return text
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/[ك]/g, 'ک')
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function digikalaListingErrorText(error: unknown): string {
  const value = error as ErrorLike;
  return normalizeProviderText({
    message: value?.message,
    code: value?.code,
    data: value?.data ?? value?.response?.data,
  });
}

/** Only the exact locked/inactive selling response is classified here. */
export function isDgkSalesLockedOrInactiveError(error: unknown): boolean {
  if (statusOf(error) !== 400) return false;
  const text = digikalaListingErrorText(error);
  const persian =
    /فروش\s+این\s+تنوع.*(?:قفل|غیرفعال)/.test(text) || /تنوع.*(?:قفل|غیرفعال).*فروش/.test(text);
  const english =
    /(?:sale|selling|sell).{0,80}(?:locked|inactive|disabled)/.test(text) ||
    /variant.{0,80}(?:locked|inactive|disabled)/.test(text);
  return persian || english;
}

export class DgkSalesLockedOrInactiveError extends Error {
  readonly code = DGK_SALES_LOCKED_OR_INACTIVE_CODE;
  readonly status = 400;
  readonly retryable = false;
  readonly causeError: unknown;

  constructor(cause: unknown) {
    super(`${DGK_SALES_LOCKED_OR_INACTIVE_CODE}: ${DGK_SALES_LOCKED_OR_INACTIVE_MESSAGE}`);
    this.name = 'DgkSalesLockedOrInactiveError';
    this.causeError = cause;
  }
}

export function asDgkSalesLockedOrInactiveError(error: unknown): DgkSalesLockedOrInactiveError {
  return error instanceof DgkSalesLockedOrInactiveError
    ? error
    : new DgkSalesLockedOrInactiveError(error);
}

/** Tokens persisted in the outbox are intentionally stable and searchable. */
export function isTerminalMarketplaceStockPushError(error: unknown): boolean {
  const text = normalizeProviderText(error);
  return (
    text.includes(DGK_SALES_LOCKED_OR_INACTIVE_CODE) ||
    text.includes('marketplace_resync_inactive') ||
    text.includes('marketplace_resync_archived') ||
    text.includes('marketplace_resync_linkage_issue')
  );
}
