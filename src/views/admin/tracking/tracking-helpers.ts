import { blue, green, orange, pink, red } from '@mui/material/colors';
import { jalaliToGregorian } from '@/lib/jalali';
import {
  MARKETPLACE_STATUS_LABELS_FA,
  ORDER_STATUS_LABELS_FA,
  toPersianStatusLabel,
} from '@/orders/constants/status-labels';
import type { ITRackServiceIdType } from './type';

export { jalaliToGregorian };

export const dateFormatter = new Intl.DateTimeFormat('fa-IR', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export const orderStatusLabels = ORDER_STATUS_LABELS_FA;

/** Digikala shipment/order statuses → Persian (per Digikala Open API). */
export const dgkStatusLabels = MARKETPLACE_STATUS_LABELS_FA;

/**
 * Map a raw status string to its Persian label, falling back to the raw value.
 *
 * The dictionaries now live in `@/orders/constants/status-labels` because the
 * admin orders API needs the same mapping, and a route importing from `views/`
 * would be the wrong direction. Two copies had already drifted: this one knew
 * `waiting`/`received`, the orders side knew none of them.
 */
export function statusToFa(raw?: string): string | null {
  if (!String(raw ?? '').trim()) return null;
  return toPersianStatusLabel(raw) || null;
}

/** Distinct, non-empty tracking codes for a tracker row. */
export function trackingCodesOf(item: { items: { trackingCode?: string }[] }): string[] {
  return Array.from(new Set(item.items.map((x) => x.trackingCode).filter((x): x is string => !!x)));
}

export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export function parseJalaliDateToIso(value: string): string | null {
  const normalized = toEnglishDigits(value.trim()).replace(/[-.]/g, '/');
  if (!normalized) return '';
  const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const jy = Number(match[1]);
  const jm = Number(match[2]);
  const jd = Number(match[3]);
  if (
    !Number.isFinite(jy) ||
    !Number.isFinite(jm) ||
    !Number.isFinite(jd) ||
    jm < 1 ||
    jm > 12 ||
    jd < 1 ||
    jd > 31
  ) {
    return null;
  }
  const [gy, gm, gd] = jalaliToGregorian(jy, jm, jd);
  return `${gy}-${String(gm).padStart(2, '0')}-${String(gd).padStart(2, '0')}`;
}

export function formatJalaliQueryDate(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(date)
    .replace(/\u200e/g, '');
}

export type IStatistic = {
  _id: ITRackServiceIdType | 'other';
  amount: number;
  count: number;
};

export const colors: Record<ITRackServiceIdType | 'other', string> = {
  basalaam: orange[600],
  dgk: red[600],
  snapp: pink[600],
  website: green[500],
  other: blue[500],
};

export const names: Record<ITRackServiceIdType | 'other', string> = {
  basalaam: 'باسلام',
  dgk: 'دیجی کالا',
  snapp: 'اسنپ‌شاپ',
  website: 'وب‌سایت',
  other: 'متفرقه',
};

export const amounts: Record<ITRackServiceIdType | 'other', number> = {
  basalaam: 10,
  dgk: 10,
  snapp: 10,
  website: 1,
  other: 1,
};

export function splitCustomerName(value: string): [string, string] {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return ['', ''];
  if (parts.length === 1) return [parts[0], ''];
  return [parts.slice(0, -1).join(' '), parts.at(-1) || ''];
}
