'use client';
import { useMemo } from 'react';
import {
  Box,
  Grid,
  IconButton,
  Stack,
  TextField,
  Typography,
  InputAdornment,
  InputBase,
} from '@mui/material';
import { useCart, type CartLine } from '@/hooks/cart/useCart';
import {
  FALLBACK_IMAGE,
  formatToman,
  QUANTITY_FORMATTER,
  formatQuantity,
  CartLineItemProps,
} from './CartLineItem';
import { roundInventoryQuantity } from '@/lib/inventory-state';

export function useCartLineItemController({
  line,
  mode = 'cart',
  availability,
}: CartLineItemProps) {
  const {
    updateQty,
    updateRequestedQty,
    removeLine,
    saveForLater,
    moveSavedToCart,
    removeSavedLine,
  } = useCart();

  const effectiveUnitPrice = useMemo(() => {
    const discount = line.variantOfferAmount ?? 0;
    return line.unitPriceBase - discount;
  }, [line.unitPriceBase, line.variantOfferAmount]);

  const { subtotal, baseSubtotal } = useMemo(() => {
    const qty = line.priceModel === 'per_unit' ? (line.requestedQty ?? 0) : (line.qty ?? 1);
    const base = (line.unitPriceBase ?? 0) * qty;
    const effective = effectiveUnitPrice * qty;
    return { subtotal: effective, baseSubtotal: base };
  }, [line.priceModel, line.qty, line.requestedQty, line.unitPriceBase, effectiveUnitPrice]);

  const min =
    typeof line.minimumOrderQuantity === 'number' && line.minimumOrderQuantity > 0
      ? line.minimumOrderQuantity
      : undefined;
  const configuredMax =
    typeof line.maximumOrderQuantity === 'number' && line.maximumOrderQuantity > 0
      ? line.maximumOrderQuantity
      : undefined;
  // The live sellable quantity beats the per-order cap: a customer can never be
  // allowed to raise a line above what the server can actually ship right now.
  const stockCap =
    mode === 'cart' && availability && availability.sellable
      ? Math.max(0, roundInventoryQuantity(availability.available))
      : undefined;
  const rawMax =
    stockCap !== undefined
      ? configuredMax !== undefined
        ? Math.min(configuredMax, stockCap)
        : stockCap
      : configuredMax;
  const max = rawMax !== undefined && min !== undefined && rawMax < min ? min : rawMax;

  const currentQty = line.priceModel === 'per_unit' ? (line.requestedQty ?? 0) : (line.qty ?? 1);
  const stockNotice = (() => {
    if (mode !== 'cart' || !availability) return undefined;
    const unit =
      line.priceModel === 'per_unit' ? (line.requestedUnit ?? line.unitOfMeasure ?? '') : 'عدد';
    if (!availability.sellable || availability.available <= 0) {
      return { severity: 'error' as const, text: 'این کالا در حال حاضر موجود نیست.' };
    }
    if (currentQty > availability.available) {
      return {
        severity: 'error' as const,
        text: `فقط ${formatQuantity(availability.available)} ${unit} قابل خرید است.`,
      };
    }
    if (availability.available <= 3 && availability.available - currentQty <= 2) {
      return {
        severity: 'warning' as const,
        text: `تنها ${formatQuantity(availability.available)} ${unit} در انبار باقی مانده است.`,
      };
    }
    return undefined;
  })();

  const toLatinDigits = (value: string) =>
    value
      .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));

  const clampPerUnit = (value: number): number | undefined => {
    if (Number.isNaN(value) || value <= 0) {
      return undefined;
    }
    let next = roundInventoryQuantity(value);
    if (min !== undefined && next < min) {
      next = min;
    }
    if (max !== undefined && next > max) {
      next = max;
    }
    return roundInventoryQuantity(next);
  };

  const clampFixed = (value: number): number | undefined => {
    if (Number.isNaN(value) || value <= 0) {
      return undefined;
    }
    let next = Math.max(1, Math.floor(value));
    if (min !== undefined && next < min) {
      next = Math.max(Math.ceil(min), 1);
    }
    if (max !== undefined && next > max) {
      next = Math.max(Math.floor(max), 1);
    }
    return next;
  };

  const quantityConstraintLabel = (() => {
    if (!min && !max) {
      return undefined;
    }
    const unitLabel =
      line.priceModel === 'per_unit' && (line.requestedUnit ?? line.unitOfMeasure)
        ? ` ${line.requestedUnit ?? line.unitOfMeasure}`
        : '';
    if (min && max) {
      return `حداقل ${formatQuantity(min)} و حداکثر ${formatQuantity(max)} در هر سفارش${unitLabel}`;
    }
    if (min) {
      return `حداقل سفارش: ${formatQuantity(min)}${unitLabel}`;
    }
    return max ? `حداکثر سفارش: ${formatQuantity(max)}${unitLabel}` : undefined;
  })();

  const handleIncrease = () => {
    if (line.priceModel === 'per_unit') {
      const current = line.requestedQty ?? 0;
      const next = clampPerUnit(current + 0.5);
      if (next === undefined) return;
      updateRequestedQty(line.variantId, next);
    } else {
      const current = line.qty ?? 1;
      const next = clampFixed(current + 1);
      if (next === undefined) return;
      updateQty(line.variantId, next);
    }
  };

  const handleDecrease = () => {
    if (line.priceModel === 'per_unit') {
      const current = line.requestedQty ?? 0;
      const nextRaw = current - 0.5;
      if (nextRaw <= 0) {
        removeLine(line.variantId);
      } else {
        const next = clampPerUnit(nextRaw);
        if (next === undefined || next <= 0) {
          removeLine(line.variantId);
        } else {
          updateRequestedQty(line.variantId, next);
        }
      }
    } else {
      const current = line.qty ?? 1;
      const nextCandidate = current - 1;
      if (nextCandidate <= 0) {
        removeLine(line.variantId);
      } else {
        const next = clampFixed(nextCandidate);
        if (next === undefined || next <= 0) {
          removeLine(line.variantId);
        } else {
          updateQty(line.variantId, next);
        }
      }
    }
  };

  const handleManualChange = (value: string) => {
    const normalized = toLatinDigits(value).trim();
    if (line.priceModel === 'per_unit') {
      const parsed = Number(normalized);
      if (Number.isNaN(parsed) || parsed <= 0) return;
      const next = clampPerUnit(parsed);
      if (next === undefined) return;
      updateRequestedQty(line.variantId, next);
    } else {
      const parsed = parseInt(normalized, 10);
      if (Number.isNaN(parsed) || parsed <= 0) return;
      const next = clampFixed(parsed);
      if (next === undefined) return;
      updateQty(line.variantId, next);
    }
  };

  const qtyDisplay = line.priceModel === 'per_unit' ? (line.requestedQty ?? 0) : (line.qty ?? 1);
  const qtyStep = line.priceModel === 'per_unit' ? 0.001 : 1;
  const unitLabel =
    line.priceModel === 'per_unit' ? (line.requestedUnit ?? line.unitOfMeasure ?? '') : '';

  return {
    line,
    mode,
    updateQty,
    updateRequestedQty,
    removeLine,
    saveForLater,
    moveSavedToCart,
    removeSavedLine,
    effectiveUnitPrice,
    subtotal,
    baseSubtotal,
    min,
    rawMax,
    max,
    clampPerUnit,
    clampFixed,
    quantityConstraintLabel,
    handleIncrease,
    handleDecrease,
    handleManualChange,
    qtyDisplay,
    qtyStep,
    unitLabel,
    stockNotice,
  };
}
