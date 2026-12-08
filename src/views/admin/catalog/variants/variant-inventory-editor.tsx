'use client';

import { useState } from 'react';
import { Stack, TextField, Typography } from '@mui/material';

import StatusBadge from '@/components/admin/status-badge';
import { faNumber } from '@/components/admin/admin-tokens';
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
    <Stack sx={{ gap: 0.75, minWidth: 0, maxWidth: { md: 240 } }}>
      <TextField
        size="small"
        label="موجودی اصلی"
        key={`stock-${variant._id}-${base}`}
        defaultValue={base}
        type="number"
        error={!!belowReservation}
        helperText={belowReservation ?? undefined}
        inputProps={{ min: state.reservedQuantity, step: inventoryStep, inputMode: 'decimal' }}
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
      <Stack direction="row" flexWrap="wrap" useFlexGap sx={{ gap: 0.5 }}>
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
      </Stack>
      <ReservationBreakdown reservations={state.reservations} />
      {state.hasIssue ? (
        <Typography variant="caption" color="error.main" sx={{ lineHeight: 1.6 }}>
          {state.overReservedBy > 0
            ? `رزرو ${faNumber(state.overReservedBy)} عدد بیشتر از موجودی اصلی است.`
            : `قابل‌فروش ثبت‌شده ${faNumber(state.availableQuantity)} است؛ مقدار صحیح ${faNumber(state.expectedAvailableQuantity)} است.`}
        </Typography>
      ) : (
        <Typography variant="caption" color="text.secondary">
          اصلی − رزرو = باقی‌مانده قابل فروش
        </Typography>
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
    </Stack>
  );
}
