import { formatJalali } from '@/lib/jalali';

/**
 * Delivery ETA estimator (backlog item 16).
 *
 * Produces an honest, deterministic delivery-time window from three signals:
 *  1. handling/preparation days (in-stock + daily cutoff),
 *  2. transit days derived from the destination province tier relative to the
 *     shipping origin, and
 *  3. optional admin-set per-carrier transit overrides (etaDaysMin/Max on a
 *     pricing row) which always win when present.
 *
 * Iranian weekend (Friday) is skipped when projecting the calendar dates so the
 * range stays realistic without pretending to be carrier-exact.
 */

const ORIGIN_PROVINCE = (process.env.SHIP_ORIGIN_PROVINCE ?? 'تهران').trim();
const CUTOFF_HOUR = 14;

// Provinces near the central/Tehran hub reachable in ~1-2 transit days.
const NEAR_PROVINCES = new Set([
  'تهران',
  'البرز',
  'قم',
  'قزوین',
  'سمنان',
  'مرکزی',
  'زنجان',
  'مازندران',
  'گیلان',
  'اصفهان',
  'همدان',
]);

// Remote provinces that typically take the longest.
const REMOTE_PROVINCES = new Set([
  'سیستان و بلوچستان',
  'هرمزگان',
  'کرمان',
  'خراسان جنوبی',
  'بوشهر',
  'ایلام',
  'کهگیلویه و بویراحمد',
]);

export type DeliveryEta = {
  minDays: number;
  maxDays: number;
  /** e.g. "۲ تا ۳ روز کاری" */
  rangeLabel: string;
  /** e.g. "بین ۱۴۰۴/۰۴/۱۷ تا ۱۴۰۴/۰۴/۱۸" */
  dateLabel: string;
};

function normalizeProvince(value?: string | null): string {
  return (value ?? '').trim();
}

function transitDaysForProvince(province: string): { min: number; max: number } {
  if (!province) return { min: 2, max: 4 };
  if (province === ORIGIN_PROVINCE) return { min: 1, max: 2 };
  if (NEAR_PROVINCES.has(province)) return { min: 2, max: 3 };
  if (REMOTE_PROVINCES.has(province)) return { min: 4, max: 6 };
  return { min: 3, max: 4 };
}

function handlingDays(inStock: boolean, now: Date): number {
  if (!inStock) return 1;
  // Ordered before the daily cutoff → handled same working day (0 extra).
  return now.getHours() < CUTOFF_HOUR ? 0 : 1;
}

/** Add `days` working days to `from`, skipping Fridays (Iran weekend). */
function addWorkingDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 5) {
      remaining -= 1;
    }
  }
  return result;
}

const toPersianNumber = (value: number): string => value.toLocaleString('fa-IR');

export function estimateDeliveryEta(input: {
  province?: string | null;
  inStock?: boolean;
  etaDaysMin?: number | null;
  etaDaysMax?: number | null;
  now?: Date;
}): DeliveryEta {
  const now = input.now ?? new Date();
  const inStock = input.inStock ?? true;
  const province = normalizeProvince(input.province);

  const handling = handlingDays(inStock, now);
  const transit =
    typeof input.etaDaysMin === 'number' && typeof input.etaDaysMax === 'number'
      ? { min: Math.max(0, input.etaDaysMin), max: Math.max(input.etaDaysMin, input.etaDaysMax) }
      : transitDaysForProvince(province);

  const minDays = handling + transit.min;
  const maxDays = handling + transit.max;

  const rangeLabel =
    minDays === maxDays
      ? `${toPersianNumber(maxDays)} روز کاری`
      : `${toPersianNumber(minDays)} تا ${toPersianNumber(maxDays)} روز کاری`;

  const minDate = addWorkingDays(now, minDays);
  const maxDate = addWorkingDays(now, maxDays);
  const dateLabel =
    minDays === maxDays
      ? formatJalali(maxDate)
      : `بین ${formatJalali(minDate)} تا ${formatJalali(maxDate)}`;

  return { minDays, maxDays, rangeLabel, dateLabel };
}
