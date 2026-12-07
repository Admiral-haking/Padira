import { isSnappVendorActive } from './vendor-status';

export type SnappConnectionSummary = {
  registered: boolean;
  severity: 'success' | 'warning' | 'error';
  state: 'active' | 'registered_inactive' | 'registered_no_branches' | 'auth_failed';
  branchCount: number;
  activeBranches: number;
  message: string;
};

type SnappConnectionResponse = {
  status?: unknown;
  data?: unknown;
};

/**
 * Keep credential persistence and provider activation separate in the UI.
 * SnappShop owns branch activation; a valid token can be stored even when all
 * returned branches are inactive, so the user needs an actionable explanation
 * instead of a misleading green “connected” toast.
 */
export function summarizeSnappConnection(
  response: SnappConnectionResponse,
): SnappConnectionSummary {
  if (response.status !== true) {
    return {
      registered: false,
      severity: 'error',
      state: 'auth_failed',
      branchCount: 0,
      activeBranches: 0,
      message: 'اسنپ‌شاپ اعتبارنامه را تأیید نکرد؛ توکن و کد یکتا را بررسی کنید.',
    };
  }

  const branches = Array.isArray(response.data) ? response.data : [];
  const activeBranches = branches.filter((branch) => {
    if (!branch || typeof branch !== 'object') return false;
    return isSnappVendorActive((branch as { status?: unknown }).status);
  }).length;

  if (activeBranches > 0) {
    return {
      registered: true,
      severity: 'success',
      state: 'active',
      branchCount: branches.length,
      activeBranches,
      message: `توکن ثبت شد و ${activeBranches.toLocaleString('fa-IR')} شعبهٔ فعال برای عملیات آماده است.`,
    };
  }

  return {
    registered: true,
    severity: 'warning',
    state: branches.length > 0 ? 'registered_inactive' : 'registered_no_branches',
    branchCount: branches.length,
    activeBranches: 0,
    message:
      branches.length > 0
        ? 'توکن ثبت شد، اما اسنپ‌شاپ هنوز شعبهٔ فعال ارائه نکرده است؛ فعال‌سازی از پنل اسنپ‌شاپ انجام می‌شود.'
        : 'توکن ثبت شد، اما اسنپ‌شاپ هیچ شعبه‌ای برنگرداند؛ وضعیت فروشگاه را در پنل اسنپ‌شاپ بررسی کنید.',
  };
}

/**
 * Keep the provider response compatible for existing callers while making the
 * two facts operators care about explicit: credentials were persisted and a
 * provider branch is ready for operations. A successful provider response
 * alone must not be rendered as an active storefront.
 */
export function buildSnappRegistrationResponse(
  vendorId: string,
  response: SnappConnectionResponse,
) {
  const summary = summarizeSnappConnection(response);
  const data = Array.isArray(response.data) ? response.data : [];

  return {
    ok: true,
    registered: summary.registered,
    vendorId,
    status: response.status === true,
    data,
    state: summary.state,
    branchCount: summary.branchCount,
    activeBranches: summary.activeBranches,
    message:
      summary.state === 'active'
        ? 'اعتبارنامه ثبت شد و شعبهٔ فعال آمادهٔ عملیات است.'
        : summary.state === 'registered_inactive'
          ? 'اعتبارنامه ثبت شد، اما هیچ شعبهٔ فعالی برای عملیات ارائه نشده است.'
          : 'اعتبارنامه ثبت شد، اما اسنپ‌شاپ هنوز شعبه‌ای برای این اتصال برنگردانده است.',
  };
}
