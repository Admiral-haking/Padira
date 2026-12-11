'use client';

import { useState } from 'react';

import StatusBadge from '@/components/admin/status-badge';
import { faNumber } from '@/components/admin/admin-tokens';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { normalizeStock } from '@/lib/stock';
import { isDiscreteInventoryTrackingUnit } from '@/lib/inventory-state';
import { getSiteInventoryState } from '@/lib/inventory-comparison-state';
import {
  ConfirmInventoryChangeDialog,
  InventoryStatus,
  ReservationBreakdown,
} from '@/components/admin/inventory/inventory-primitives';

import type { VariantResponse } from './type';

/**
 * The base / reserved / remaining trio for one variant.
 *
 * The three figures used to be `Chip`s in `info`, `success`/`error` and
 * `warning` — four colours whose only job was to tell three numbers apart, on a
 * palette where `error` and `warning` sit ΔE 14.4 apart. They are labelled
 * badges now, and the labels are the thing that distinguishes them.
 */
export default function VariantInventoryEditor({
  variant,
  onCommit,
}: {
  variant: VariantResponse;
  onCommit: (value: number) => void;
}) {
  const [belowReservation, setBelowReservation] = useState<string | null>(null);
  const [pendingQuantity, setPendingQuantity] = useState<number | null>(null);
  const base = normalizeStock(variant.inventory.baseQuantity ?? variant.inventory.quantity);
  const inventoryStep = isDiscreteInventoryTrackingUnit(variant.inventory.trackingUnit) ? 1 : 0.001;
  // The site ledger is authoritative; cached listing holds can be older or
  // describe warehouse stock and must not replace its reservation breakdown.
  const state = getSiteInventoryState({
    baseQuantity: base,
    availableQuantity: variant.inventory.quantity,
    // External reservations belong to disabled integrations in Padira. Keep
    // the active editor scoped to the site's own order ledger.
    reservations: { site: variant.inventory.reservations?.site },
  });
  const sellableQuantity = state.expectedAvailableQuantity;
  const lowStockThreshold = Math.max(0, normalizeStock(variant.inventory.lowStockThreshold));

  return (
    <div className="min-w-0 space-y-2 md:max-w-[240px]">
      <div className="space-y-1">
        <Label htmlFor={`stock-${variant._id}`} className="text-xs font-medium">
          موجودی اصلی
        </Label>
        <Input
          id={`stock-${variant._id}`}
          key={`stock-${variant._id}-${base}`}
          defaultValue={base}
          type="number"
          min={state.reservedQuantity}
          step={inventoryStep}
          inputMode="decimal"
          aria-invalid={Boolean(belowReservation)}
          aria-describedby={belowReservation ? `stock-error-${variant._id}` : undefined}
          className={
            belowReservation ? 'h-9 border-destructive focus-visible:ring-destructive/20' : 'h-9'
          }
          onChange={() => {
            if (belowReservation) setBelowReservation(null);
          }}
          onBlur={(event) => {
            const next = normalizeStock(event.target.value);
            // Below the active holds is a rejection, not something to quietly round
            // up: silently rewriting a typed 0 into the reserved total made the
            // field look broken and hid a real ledger conflict from the operator.
            if (next < state.reservedQuantity) {
              setBelowReservation(
                `کمتر از رزرو فعال (${faNumber(state.reservedQuantity)}) قابل ثبت نیست.`,
              );
              return;
            }
            // Only an actual change is worth a round-trip. This used to fire on
            // EVERY blur — an unchanged value became a forced re-push to all three
            // platforms plus a full page refetch, so simply tabbing across the
            // table burned the marketplace rate limits that real pushes need.
            if (next === base) return;
            setBelowReservation(null);
            setPendingQuantity(next);
          }}
        />
        {belowReservation ? (
          <p id={`stock-error-${variant._id}`} role="alert" className="text-xs text-destructive">
            {belowReservation}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1">
        <InventoryStatus
          available={sellableQuantity}
          threshold={lowStockThreshold}
          unknown={!Number.isFinite(sellableQuantity)}
        />
        <StatusBadge
          tone="neutral"
          label={`رزرو سایت ${faNumber(state.reservations.site)}`}
          title={
            state.reservations.site > 0 ? 'رزرو ثبت‌شده در سایت' : 'رزروی در سایت ثبت نشده است'
          }
        />
        <StatusBadge
          tone={state.hasIssue ? 'critical' : 'success'}
          label={`باقی‌مانده ${faNumber(state.expectedAvailableQuantity)}`}
        />
      </div>
      <ReservationBreakdown reservations={state.reservations} />
      {state.hasIssue ? (
        <p className="text-xs leading-relaxed text-destructive">
          {state.overReservedBy > 0
            ? `رزرو ${faNumber(state.overReservedBy)} عدد بیشتر از موجودی اصلی است.`
            : `قابل‌فروش ثبت‌شده ${faNumber(state.availableQuantity)} است؛ مقدار صحیح ${faNumber(state.expectedAvailableQuantity)} است.`}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">اصلی − رزرو = باقی‌مانده قابل فروش</p>
      )}
      <ConfirmInventoryChangeDialog
        open={pendingQuantity !== null}
        description={`موجودی اصلی از ${faNumber(base)} به ${pendingQuantity === null ? '—' : faNumber(pendingQuantity)} تغییر می‌کند. رزرو فعال: ${faNumber(state.reservedQuantity)}.`}
        onCancel={() => setPendingQuantity(null)}
        onConfirm={() => {
          if (pendingQuantity !== null) onCommit(pendingQuantity);
          setPendingQuantity(null);
        }}
      />
    </div>
  );
}
