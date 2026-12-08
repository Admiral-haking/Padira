'use client';

import { useCallback } from 'react';
import { toast } from 'sonner';
import { parseLocalizedNumber } from './index';
import type { VariantResponse } from './type';
import type { VariantBulkPreviewItem } from './variants-types';

type StringSetter = (value: string | ((previous: string) => string)) => void;
type StringListSetter = (value: string[] | ((previous: string[]) => string[])) => void;
type BooleanSetter = (value: boolean | ((previous: boolean) => boolean)) => void;

type BulkFormActionsOptions = {
  variants: VariantResponse[];
  selectedIds: Set<string>;
  bulkDiscountPercent: string;
  bulkDiscountFinalPrice: string;
  bulkDiscountMode: 'percent' | 'finalPrice';
  setBulkEditTargets: StringListSetter;
  setBulkSiteTargets: StringListSetter;
  setBulkVendorTargets: (value: Record<string, string[]>) => void;
  setBulkEditActive: (value: 'none' | 'activate' | 'deactivate') => void;
  setBulkEditPriceMode: (value: 'set' | 'increase' | 'decrease') => void;
  setBulkEditPriceValue: StringSetter;
  setBulkEditPriceRound: StringSetter;
  setBulkEditQuantity: StringSetter;
  setBulkAttributeKey: StringSetter;
  setBulkAttributeValue: StringSetter;
  setBulkAttributeMultiple: BooleanSetter;
  setBulkEditPreview: (value: VariantBulkPreviewItem[]) => void;
  setBulkDiscountTargets: StringListSetter;
  setBulkDiscountPercent: StringSetter;
  setBulkDiscountFinalPrice: StringSetter;
  setBulkDiscountMode: (value: 'percent' | 'finalPrice') => void;
  setBulkDiscountRoundTo: StringSetter;
  setBulkDiscountLabel: StringSetter;
  setBulkDiscountStartsAt: StringSetter;
  setBulkDiscountEndsAt: StringSetter;
};

export function useVariantBulkFormActions({
  variants,
  selectedIds,
  bulkDiscountPercent,
  bulkDiscountFinalPrice,
  bulkDiscountMode,
  setBulkEditTargets,
  setBulkSiteTargets,
  setBulkVendorTargets,
  setBulkEditActive,
  setBulkEditPriceMode,
  setBulkEditPriceValue,
  setBulkEditPriceRound,
  setBulkEditQuantity,
  setBulkAttributeKey,
  setBulkAttributeValue,
  setBulkAttributeMultiple,
  setBulkEditPreview,
  setBulkDiscountTargets,
  setBulkDiscountPercent,
  setBulkDiscountFinalPrice,
  setBulkDiscountMode,
  setBulkDiscountRoundTo,
  setBulkDiscountLabel,
  setBulkDiscountStartsAt,
  setBulkDiscountEndsAt,
}: BulkFormActionsOptions) {
  const resetBulkEditForm = useCallback(() => {
    setBulkEditTargets(['site']);
    setBulkSiteTargets([]);
    setBulkVendorTargets({});
    setBulkEditActive('none');
    setBulkEditPriceMode('set');
    setBulkEditPriceValue('');
    setBulkEditPriceRound('1000');
    setBulkEditQuantity('');
    setBulkAttributeKey('');
    setBulkAttributeValue('');
    setBulkAttributeMultiple(false);
    setBulkEditPreview([]);
    setBulkDiscountTargets(['site']);
    setBulkDiscountPercent('');
    setBulkDiscountFinalPrice('');
    setBulkDiscountRoundTo('1000');
    setBulkDiscountLabel('');
    setBulkDiscountStartsAt('');
    setBulkDiscountEndsAt('');
  }, [
    setBulkAttributeKey,
    setBulkAttributeMultiple,
    setBulkAttributeValue,
    setBulkDiscountEndsAt,
    setBulkDiscountFinalPrice,
    setBulkDiscountLabel,
    setBulkDiscountPercent,
    setBulkDiscountStartsAt,
    setBulkDiscountRoundTo,
    setBulkDiscountTargets,
    setBulkEditActive,
    setBulkEditPreview,
    setBulkEditPriceMode,
    setBulkEditPriceRound,
    setBulkEditPriceValue,
    setBulkEditTargets,
    setBulkEditQuantity,
    setBulkSiteTargets,
    setBulkVendorTargets,
  ]);

  const toggleBulkEditTarget = useCallback(
    (target: string, checked: boolean) => {
      if (target !== 'site') return;
      setBulkEditPreview([]);
      setBulkEditTargets((previous) => {
        const next = checked
          ? Array.from(new Set([...previous, target]))
          : previous.filter((value) => value !== target);
        return next.length ? next : previous;
      });
    },
    [setBulkEditPreview, setBulkEditTargets],
  );

  const resetBulkDiscountForm = useCallback(() => {
    setBulkDiscountTargets(['site']);
    setBulkDiscountPercent('');
    setBulkDiscountFinalPrice('');
    setBulkDiscountMode('percent');
    setBulkDiscountRoundTo('1000');
    setBulkDiscountLabel('');
    setBulkDiscountStartsAt('');
    setBulkDiscountEndsAt('');
  }, [
    setBulkDiscountEndsAt,
    setBulkDiscountFinalPrice,
    setBulkDiscountLabel,
    setBulkDiscountMode,
    setBulkDiscountPercent,
    setBulkDiscountRoundTo,
    setBulkDiscountStartsAt,
    setBulkDiscountTargets,
  ]);

  const toggleBulkDiscountTarget = useCallback(
    (target: string, checked: boolean) => {
      if (target !== 'site') return;
      setBulkDiscountTargets((previous) => {
        const next = checked
          ? Array.from(new Set([...previous, target]))
          : previous.filter((value) => value !== target);
        return next.length ? next : previous;
      });
    },
    [setBulkDiscountTargets],
  );

  const toggleBulkDiscountMode = useCallback(
    (mode: 'percent' | 'finalPrice') => {
      if (mode === bulkDiscountMode) return;
      const selected = variants.find((item) => selectedIds.has(item._id));
      const base = Number(selected?.price?.amount ?? 0);
      if (!(base > 0)) return toast.error('برای تبدیل تخفیف، قیمت پایه کالای انتخاب‌شده پیدا نشد');
      if (mode === 'finalPrice') {
        const percent = parseLocalizedNumber(bulkDiscountPercent, NaN);
        if (Number.isFinite(percent)) {
          setBulkDiscountFinalPrice(String(Math.max(1, Math.round(base * (1 - percent / 100)))));
        }
        setBulkDiscountPercent('');
      } else {
        const finalPrice = parseLocalizedNumber(bulkDiscountFinalPrice, NaN);
        if (Number.isFinite(finalPrice)) {
          setBulkDiscountPercent(
            String(Math.max(0, Math.min(99, Math.round((1 - finalPrice / base) * 100)))),
          );
        }
        setBulkDiscountFinalPrice('');
      }
      setBulkDiscountMode(mode);
      setBulkEditPreview([]);
    },
    [
      bulkDiscountFinalPrice,
      bulkDiscountMode,
      bulkDiscountPercent,
      selectedIds,
      setBulkDiscountFinalPrice,
      setBulkDiscountMode,
      setBulkDiscountPercent,
      setBulkEditPreview,
      variants,
    ],
  );

  return {
    resetBulkEditForm,
    toggleBulkEditTarget,
    resetBulkDiscountForm,
    toggleBulkDiscountTarget,
    toggleBulkDiscountMode,
  };
}
