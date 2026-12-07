import {
  INVENTORY_QUANTITY_EPSILON,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';

export type InventoryRiskLevel = 'critical' | 'warning' | 'ok';

export type InventoryRiskInput = {
  siteBaseQuantity: unknown;
  siteAvailableQuantity: unknown;
  siteExpectedAvailableQuantity: unknown;
  siteReservedTotal: unknown;
  overReservedBy?: unknown;
  hasMarketplaceMismatch?: boolean;
  lastStockChangeAt?: Date | string | null;
};

export type InventoryRiskResult = {
  level: InventoryRiskLevel;
  score: number;
  reasons: string[];
};

function envNumber(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function inventoryRiskThresholds() {
  return {
    quantityMismatchAbsolute: envNumber('INVENTORY_ALERT_MIN_ABSOLUTE_DELTA', 2),
    quantityMismatchRatio: envNumber('INVENTORY_ALERT_MIN_RATIO', 0.3),
    staleChangeHours: envNumber('INVENTORY_STALE_CHANGE_HOURS', 72),
  };
}

export function evaluateInventoryRisk(input: InventoryRiskInput): InventoryRiskResult {
  const thresholds = inventoryRiskThresholds();
  const base = normalizeInventoryQuantity(input.siteBaseQuantity);
  const available = normalizeInventoryQuantity(input.siteAvailableQuantity);
  const expected = normalizeInventoryQuantity(input.siteExpectedAvailableQuantity);
  const reserved = normalizeInventoryQuantity(input.siteReservedTotal);
  const overReservedBy = normalizeInventoryQuantity(input.overReservedBy);
  const availableDelta = roundInventoryQuantity(available - expected);
  const absoluteDelta = Math.abs(availableDelta);
  const ratio = base > 0 ? absoluteDelta / base : absoluteDelta > 0 ? 1 : 0;
  const reasons: string[] = [];
  let score = 0;

  if (overReservedBy > INVENTORY_QUANTITY_EPSILON) {
    score += 100;
    reasons.push(`رزروها ${overReservedBy} واحد بیشتر از موجودی اصلی هستند.`);
  }

  if (
    absoluteDelta > INVENTORY_QUANTITY_EPSILON &&
    (absoluteDelta >= thresholds.quantityMismatchAbsolute ||
      ratio >= thresholds.quantityMismatchRatio)
  ) {
    score += 80;
    reasons.push(`موجودی قابل فروش ${availableDelta > 0 ? 'بیشتر' : 'کمتر'} از مقدار فرمولی است.`);
  } else if (absoluteDelta > INVENTORY_QUANTITY_EPSILON) {
    score += 35;
    reasons.push('موجودی قابل فروش با فرمول پایه منهای رزرو برابر نیست.');
  }

  if (input.hasMarketplaceMismatch) {
    score += 45;
    reasons.push('حداقل یک مارکت‌پلیس با موجودی هدف اختلاف دارد.');
  }

  if (
    base > 0 &&
    available <= INVENTORY_QUANTITY_EPSILON &&
    reserved <= INVENTORY_QUANTITY_EPSILON
  ) {
    score += 25;
    reasons.push('موجودی اصلی مثبت است اما موجودی قابل فروش صفر نمایش داده می‌شود.');
  }

  const lastChange = input.lastStockChangeAt ? new Date(input.lastStockChangeAt).getTime() : NaN;
  if (Number.isFinite(lastChange)) {
    const ageHours = (Date.now() - lastChange) / 3_600_000;
    if (input.hasMarketplaceMismatch && ageHours >= thresholds.staleChangeHours) {
      score += 20;
      reasons.push('اختلاف مارکت‌پلیس بیش از آستانه زمانی باقی مانده است.');
    }
  }

  return {
    level: score >= 100 ? 'critical' : score > 0 ? 'warning' : 'ok',
    score,
    reasons,
  };
}
