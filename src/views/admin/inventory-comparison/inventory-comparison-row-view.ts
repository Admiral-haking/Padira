import type { InventoryComparisonItem, ServiceName } from './inventory-comparison-types';
import {
  getDigikalaEffectiveReservation,
  getServiceStockState,
} from '@/lib/inventory-comparison-state';

export type ServiceStockRow = NonNullable<InventoryComparisonItem['services'][ServiceName]>[number];
export type ServiceChipColor = 'error' | 'info' | 'success';

export function relativeTime(date: Date, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - date.getTime()) / 60_000));
  if (minutes < 1) return 'همین الان';
  if (minutes < 60) return `${new Intl.NumberFormat('fa-IR').format(minutes)} دقیقه قبل`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${new Intl.NumberFormat('fa-IR').format(hours)} ساعت قبل`;
  return `${new Intl.NumberFormat('fa-IR').format(Math.floor(hours / 24))} روز قبل`;
}

export function mismatchIntensity(difference: number, expected: number): number {
  const ratio = Math.abs(difference) / Math.max(1, Math.abs(expected));
  return Math.min(0.2, 0.055 + ratio * 0.145);
}

export function buildServiceStockView({
  row,
  service,
  siteStock,
  marketplaceStock,
}: {
  row: ServiceStockRow;
  service: ServiceName;
  siteStock: number;
  marketplaceStock: number;
}) {
  const sellerReservation =
    service === 'digikala' ? Math.max(0, Number(row.sellerReservation ?? 0) || 0) : 0;
  const siteReservation =
    service === 'digikala' ? Math.max(0, Number(row.digikalaReservation ?? 0) || 0) : 0;
  const activeOrderReservation =
    service === 'digikala' ? Math.max(0, Number(row.activeOrderReservation ?? 0) || 0) : 0;
  const warehouseStock =
    service === 'digikala' ? Math.max(0, Number(row.warehouseStock ?? 0) || 0) : 0;
  const onTheWayStock =
    service === 'digikala' ? Math.max(0, Number(row.onTheWayStock ?? 0) || 0) : 0;
  const ledgerReservation = sellerReservation + siteReservation;
  const reservation =
    service === 'digikala'
      ? getDigikalaEffectiveReservation({
          sellerReservation: row.sellerReservation,
          digikalaReservation: row.digikalaReservation,
          activeOrderReservation: row.activeOrderReservation,
        })
      : 0;
  const stockState = getServiceStockState({
    quantity: row.quantity,
    availableQuantity: marketplaceStock,
    reservationQuantity: reservation,
    marketplaceHeldQuantity: warehouseStock,
  });
  const hasReservation = stockState.reservationQuantity > 0;
  const updatedAt = row.updatedAt ? new Date(row.updatedAt) : null;
  return {
    activeOrderReservation,
    color: (stockState.mismatch ? 'error' : 'success') as ServiceChipColor,
    hasReservation,
    ledgerReservation,
    onTheWayStock,
    reservation,
    reservationBalanced: hasReservation && !stockState.mismatch,
    sellerReservation,
    siteReservation,
    siteStock,
    stockState,
    updatedAt,
    validUpdatedAt: Boolean(updatedAt && Number.isFinite(updatedAt.getTime())),
    warehouseStock,
  };
}
