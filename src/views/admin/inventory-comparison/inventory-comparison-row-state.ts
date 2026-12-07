import {
  getDigikalaEffectiveReservation,
  getServiceStockState,
} from '@/lib/inventory-comparison-state';

import { numberFormatter } from './inventory-comparison-helpers';
import type { InventoryComparisonItem } from './inventory-comparison-types';

export type ComparisonStatusItem = {
  key: string;
  color: 'default' | 'error' | 'warning' | 'info' | 'success';
  label: string;
  title?: string;
  warning?: boolean;
};

export type ComparisonRowState = {
  statusItems: ComparisonStatusItem[];
  availabilityIssue: boolean;
  reservationOnly: boolean;
  hasServices: boolean;
  riskLevel: 'critical' | 'warning' | 'ok';
  /** True when this row must be fixed before any sync is allowed. */
  syncBlocked: boolean;
};

/**
 * The row's derived state, shared by the desktop table, the mobile card, and the
 * detail drawer — three surfaces that must never disagree about whether a row is
 * safe to sync.
 */
export function buildComparisonRowState(item: InventoryComparisonItem): ComparisonRowState {
  const dgkReservation = (row: (typeof item.services.digikala)[number]) =>
    getDigikalaEffectiveReservation(row);
  const hasReservation = item.services.digikala.some((row) => dgkReservation(row) > 0);
  const reservationOnly =
    hasReservation &&
    !item.hasMismatch &&
    !item.services.digikala.some(
      (row) =>
        getServiceStockState({
          quantity: row.quantity,
          availableQuantity: item.marketplaceStock ?? item.siteStock,
          reservationQuantity: dgkReservation(row),
        }).mismatch,
    );

  const hasServices = item.linkedServiceCount > 0;
  const availabilityIssue = Boolean(item.availabilityIssue);
  const riskLevel = item.inventoryRiskLevel ?? 'ok';
  const statusItems: ComparisonStatusItem[] = [];

  const discrepancyLabels = {
    real: { color: 'error' as const, label: 'مغایرت واقعی', warning: true },
    data_error: { color: 'error' as const, label: 'خطای داده', warning: true },
    timing: { color: 'info' as const, label: 'اختلاف زمانی', warning: false },
    reservation: { color: 'info' as const, label: 'اختلاف ناشی از رزرو', warning: false },
    sync_failure: { color: 'warning' as const, label: 'خطای همگام‌سازی', warning: true },
    manual_review: { color: 'warning' as const, label: 'نیازمند بررسی دستی', warning: true },
  } as const;
  const discrepancy = item.discrepancyClassification
    ? discrepancyLabels[item.discrepancyClassification as keyof typeof discrepancyLabels]
    : undefined;
  if (discrepancy) {
    statusItems.push({ key: 'discrepancy-classification', ...discrepancy });
  }

  if (riskLevel !== 'ok') {
    statusItems.push({
      key: 'inventory-risk',
      color: riskLevel === 'critical' ? 'error' : 'warning',
      label:
        riskLevel === 'critical'
          ? `ریسک بحرانی ${numberFormatter.format(item.inventoryRiskScore ?? 0)}`
          : `ریسک ${numberFormatter.format(item.inventoryRiskScore ?? 0)}`,
      title: item.inventoryRiskReasons?.join('\n'),
      warning: true,
    });
  }
  if (Number(item.overReservedBy ?? 0) > 0) {
    statusItems.push({
      key: 'over-reserved',
      color: 'error',
      label: `رزرو اضافه ${numberFormatter.format(item.overReservedBy)}`,
      warning: true,
    });
  }
  if (item.siteQuantityMismatch) {
    statusItems.push({
      key: 'quantity-mismatch',
      color: 'error',
      label: 'خطای محاسبه باقی‌مانده',
      warning: true,
    });
  }
  if (item.hasMismatch) {
    statusItems.push({
      key: 'service-mismatch',
      color: 'warning',
      label: 'اختلاف با سرویس',
      warning: true,
    });
  }
  if (item.fullyReserved && !availabilityIssue) {
    statusItems.push({ key: 'fully-reserved', color: 'info', label: 'تماماً رزروشده' });
  } else if (reservationOnly) {
    statusItems.push({ key: 'reservation', color: 'info', label: 'رزرو فعال' });
  }
  if (item.linkedServiceCount === 0) {
    statusItems.push({ key: 'unlinked', color: 'default', label: 'بدون اتصال' });
  } else if (item.missingServices?.length > 0) {
    statusItems.push({ key: 'partial', color: 'info', label: 'اتصال ناقص' });
  }
  if (!statusItems.length) {
    statusItems.push({ key: 'synced', color: 'success', label: 'هماهنگ' });
  }

  return {
    statusItems,
    availabilityIssue,
    reservationOnly,
    hasServices,
    riskLevel,
    syncBlocked: !hasServices,
  };
}
