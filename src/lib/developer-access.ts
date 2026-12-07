export const DEVELOPER_ACCESS_COOKIE = 'developer_access';
// Keep privileged access entirely outside the repository. An unset secret
// deliberately fails closed instead of silently enabling a shared password.
export function getDeveloperPhone(): string {
  return process.env.DEVELOPER_PHONE?.trim() || '';
}

export function getDeveloperAccessToken(): string {
  return process.env.DEVELOPER_ACCESS_TOKEN?.trim() || '';
}

export function getDeveloperAccessPassword(): string {
  return process.env.DEVELOPER_ACCESS_PASSWORD?.trim() || '';
}

/** Compare privileged runtime secrets without leaking equality timing. */
export function safeDeveloperSecretEqual(actual: string, expected: string): boolean {
  // This module is imported by middleware, which runs in the Edge runtime and
  // cannot bundle node:crypto. Keep the comparison synchronous and runtime
  // portable; the length check is folded into the accumulated difference so
  // callers still get a single fail-closed comparison path.
  let difference = actual.length ^ expected.length;
  const maxLength = Math.max(actual.length, expected.length);
  for (let index = 0; index < maxLength; index += 1) {
    difference |= (actual.charCodeAt(index) || 0) ^ (expected.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export function isDeveloperPasswordConfigured(): boolean {
  return Boolean(getDeveloperAccessPassword() && getDeveloperAccessToken());
}

function normalizePhone(value: string): string {
  const latinDigits = value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const digits = latinDigits.replace(/\D/g, '');
  if (digits.startsWith('0098')) return `0${digits.slice(4)}`;
  if (digits.startsWith('98')) return `0${digits.slice(2)}`;
  return digits;
}

export function isDeveloperPhone(phone: string): boolean {
  const configured = normalizePhone(getDeveloperPhone());
  return Boolean(configured) && normalizePhone(phone) === configured;
}

export const developerProtectedPages = [
  {
    title: 'سلامت مارکت پلیس ها',
    href: '/admin/marketplace-health',
  },
  {
    title: 'مدیریت انبار WMS',
    href: '/admin/wms',
  },
  {
    title: 'موتور سئوی خودکار',
    href: '/admin/seo',
  },
  {
    title: 'کنترل کیفیت پرداخت ها',
    href: '/admin/payment-quality',
  },
  {
    title: 'لاگ خطاها',
    href: '/admin/error-logs',
  },
  {
    title: 'فعالیت کاربران',
    href: '/admin/audit-logs',
  },
  {
    title: 'مانیتورینگ مشتریان',
    href: '/admin/customer-monitoring',
  },
  {
    title: 'حسابداری هلو',
    href: '/admin/holoo',
  },
  {
    title: 'اطلاعات سایت',
    href: '/admin/settings/site-info',
  },
  {
    title: 'پیکربندی سایت',
    href: '/admin/settings/site-config',
  },
  {
    title: 'ربات بله',
    href: '/admin/bale',
  },
] as const;

export const developerProtectedPageHrefs = developerProtectedPages.map((page) => page.href);

export function isDeveloperProtectedPath(pathname: string): boolean {
  return developerProtectedPageHrefs.some(
    (href) => pathname === href || pathname.startsWith(`${href}/`),
  );
}
