import { normalizeStock } from '@/lib/stock';
import {
  computeVisibleInventory,
  inventoryQuantitiesEqual,
  toMarketplaceStockQuantity,
} from '@/lib/inventory-state';
import { getServiceStockState } from '@/lib/inventory-comparison-state';
import {
  applyMarketplaceSafetyBuffer,
  DEFAULT_MARKETPLACE_SAFETY_BUFFER,
} from '@/lib/marketplace-stock';

import type { VariantResponse } from './type';

export type StockMismatchDetail = {
  rowIndex: number;
  service: 'دیجی‌کالا' | 'اسنپ‌شاپ' | 'باسلام';
  vendorId?: string;
  actual: number;
  expected: number;
  accepted?: number[];
  reserved?: number;
};

export type PriceMismatchDetail = {
  rowIndex: number;
  service: StockMismatchDetail['service'];
  vendorId?: string;
  actual: number;
  expected: number;
};

const toSafeStock = (value: unknown) => Math.max(0, normalizeStock(value));

/**
 * Every marketplace row whose stock disagrees with the site's sellable figure.
 *
 * Lifted out of the variants view file unchanged: the view was 1,199 lines and
 * this is pure derivation with no JSX in it, so it belongs beside the other
 * inventory helpers rather than above the render function.
 */
export function getStockMismatchDetails(variant: VariantResponse): StockMismatchDetail[] {
  const marketplaceStock = toMarketplaceStockQuantity(variant.inventory?.quantity);
  const safetyBuffer = variant.marketplaceStockBuffer ?? DEFAULT_MARKETPLACE_SAFETY_BUFFER;
  const details: StockMismatchDetail[] = [];
  // Multiple Digikala rows can describe the same shared reservation state
  // across seller branches. Summing them double-counts the same units and
  // falsely marks Basalam/Snapp as mismatched.
  // inventory.quantity is already base minus all active reservations. Applying
  // channel reservations again here made correct Snapp/Basalam rows look red.
  const otherMarketplaceStock = marketplaceStock;
  const dgkSharedAvailable = marketplaceStock;
  const dgkBufferedAvailable = applyMarketplaceSafetyBuffer(marketplaceStock, safetyBuffer);
  const dgkRows = (variant.dgk ?? []).filter(
    (row) => row.active !== false && row.archived !== true && !row.linkageIssue,
  );
  const dgkReservations = Object.fromEntries(
    dgkRows.map((row) => [
      row._id,
      toSafeStock(row.sellerReservation ?? 0) + toSafeStock(row.digikalaReservation ?? 0),
    ]),
  );
  const dgkPriorityOrder = dgkRows.map((row) => row._id);

  variant.dgk?.forEach((row, rowIndex) => {
    // A disconnected listing has no authoritative stock to compare. Treating
    // retired/disabled marketplace rows as drift painted the entire variants
    // screen red after a marketplace integration was paused.
    if (row.active === false || row.archived === true || row.linkageIssue) return;
    // A Digikala branch with a reservation is fine in EITHER state: still listing the
    // reserved units (quantity = available + reserved) or having pulled them
    // (quantity = available). These are two exact accepted states; an intermediate
    // value is still a real «مغایرت».
    const reserved =
      toSafeStock(row.sellerReservation ?? 0) + toSafeStock(row.digikalaReservation ?? 0);
    const held = toSafeStock(row.warehouseStock);
    // Digikala exposes seller stock and warehouse-held stock separately. The
    // expected side already includes the warehouse units, so the actual side
    // must use the same effective quantity before comparing them.
    const actual = toSafeStock(row.quantity) + held;
    // `inventory.quantity` is already sellable (base minus reservations). A
    // Digikala listing may report either only sellable units or sellable units
    // plus the reservation held by that seller. Do not subtract the same
    // reservation from sellable stock a second time.
    const rowAvailable = computeVisibleInventory({
      totalQuantity: dgkSharedAvailable,
      accountId: row._id,
      reservations: dgkReservations,
      priorityOrder: dgkPriorityOrder,
    });
    const bufferedRowAvailable = computeVisibleInventory({
      totalQuantity: dgkBufferedAvailable,
      accountId: row._id,
      reservations: dgkReservations,
      priorityOrder: dgkPriorityOrder,
    });
    const accepted = [
      rowAvailable + held,
      bufferedRowAvailable + held,
      dgkSharedAvailable + held,
      dgkSharedAvailable + reserved + held,
      dgkBufferedAvailable + held,
      dgkBufferedAvailable + reserved + held,
    ];
    if (!accepted.some((expected) => inventoryQuantitiesEqual(actual, expected))) {
      details.push({
        rowIndex,
        service: 'دیجی‌کالا',
        vendorId: row.vendorId,
        actual,
        expected: accepted[0]!,
        accepted,
        reserved,
      });
    }
  });

  variant.snp?.forEach((row, rowIndex) => {
    if (row.active === false || row.archived === true || row.linkageIssue) return;
    const actual = toSafeStock(row.quantity);
    const state = getServiceStockState({
      quantity: actual,
      availableQuantity: Math.max(0, otherMarketplaceStock),
      reservationQuantity: 0,
      safetyBuffer,
    });
    if (state.mismatch) {
      details.push({
        rowIndex,
        service: 'اسنپ‌شاپ',
        vendorId: row.vendorId,
        actual,
        expected: state.nearestExpectedQuantity,
        accepted: state.acceptedQuantities,
      });
    }
  });

  variant.bsl?.forEach((row, rowIndex) => {
    if (row.active === false || row.archived === true || row.linkageIssue) return;
    const actual = toSafeStock(row.quantity);
    const state = getServiceStockState({
      quantity: actual,
      availableQuantity: Math.max(0, otherMarketplaceStock),
      reservationQuantity: 0,
      safetyBuffer,
    });
    if (state.mismatch) {
      details.push({
        rowIndex,
        service: 'باسلام',
        vendorId: row.vendorId,
        actual,
        expected: state.nearestExpectedQuantity,
        accepted: state.acceptedQuantities,
      });
    }
  });

  return details;
}

export function formatStockMismatchDetail(detail: StockMismatchDetail) {
  const vendor = detail.vendorId ? ` / فروشنده ${detail.vendorId}` : '';
  const reserved =
    detail.reserved !== undefined && detail.reserved > 0
      ? `، رزرو ${detail.reserved.toLocaleString('fa-IR')}`
      : '';
  const expected = detail.accepted?.length
    ? `مقادیر قابل قبول ${detail.accepted.map((value) => value.toLocaleString('fa-IR')).join(' یا ')}`
    : `انتظار ${detail.expected.toLocaleString('fa-IR')}`;
  return `${detail.service}${vendor}: موجودی ${detail.actual.toLocaleString('fa-IR')}، ${expected}${reserved}`;
}

/**
 * Provider price drift is an observation, not a repair instruction. Keep it
 * separate from stock mismatches so the table can explain exactly which field
 * differs without implying that a scheduled sync will overwrite the provider.
 */
export function getPriceMismatchDetails(variant: VariantResponse): PriceMismatchDetail[] {
  const expected = Math.floor(Number(variant.price?.amount ?? 0));
  if (!Number.isFinite(expected) || expected <= 0) return [];

  const details: PriceMismatchDetail[] = [];
  const add = (
    service: PriceMismatchDetail['service'],
    rows: Array<{
      price?: unknown;
      vendorId?: string;
      active?: boolean;
      archived?: boolean;
      linkageIssue?: string;
    }>,
  ) => {
    rows.forEach((row, rowIndex) => {
      if (row.active === false || row.archived === true || row.linkageIssue) return;
      const actual = Math.floor(Number(row.price ?? 0));
      if (!Number.isFinite(actual) || actual === expected) return;
      details.push({ service, rowIndex, vendorId: row.vendorId, actual, expected });
    });
  };

  add('دیجی‌کالا', variant.dgk ?? []);
  add('اسنپ‌شاپ', variant.snp ?? []);
  add('باسلام', variant.bsl ?? []);
  return details;
}

export function formatPriceMismatchDetail(detail: PriceMismatchDetail) {
  const vendor = detail.vendorId ? ` / فروشنده ${detail.vendorId}` : '';
  return `${detail.service}${vendor}: قیمت مقصد ${detail.actual.toLocaleString('fa-IR')} تومان، قیمت سایت ${detail.expected.toLocaleString('fa-IR')} تومان`;
}
