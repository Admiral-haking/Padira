import { useCallback, useMemo, useState } from 'react';
import type { VariantBulkPreviewItem } from './variants-types';
import { useVariantBulkPresets, type VariantBulkPresetPayload } from './use-variant-bulk-presets';
import type {
  VariantBulkApplyReport,
  VariantBulkJobState,
  VariantResyncReportItem,
} from './variant-bulk.types';

export function useVariantBulkEditorState() {
  // Padira is currently a site-only catalog. Keep the legacy field in the
  // controller contract for compatibility with presets and handlers, but make
  // it impossible for active UI state to opt into an external write.
  const sync = false;
  const setSync = useCallback((_value: boolean) => undefined, []);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [resyncReport, setResyncReport] = useState<VariantResyncReportItem[] | null>(null);
  const [bulkConfirm, setBulkConfirm] = useState<null | { active: boolean }>(null);
  const [bulkDiscountOpen, setBulkDiscountOpen] = useState(false);
  const [bulkDiscountTargets, setBulkDiscountTargets] = useState<string[]>(['site']);
  const [bulkDiscountPercent, setBulkDiscountPercent] = useState('');
  const [bulkDiscountFinalPrice, setBulkDiscountFinalPrice] = useState('');
  const [bulkDiscountMode, setBulkDiscountMode] = useState<'percent' | 'finalPrice'>('percent');
  const [bulkDiscountRoundTo, setBulkDiscountRoundTo] = useState('1000');
  const [bulkDiscountLabel, setBulkDiscountLabel] = useState('');
  const [bulkDiscountStartsAt, setBulkDiscountStartsAt] = useState('');
  const [bulkDiscountEndsAt, setBulkDiscountEndsAt] = useState('');
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkEditTargets, setBulkEditTargets] = useState<string[]>(['site']);
  const [bulkSiteTargets, setBulkSiteTargets] = useState<string[]>([]);
  const [bulkVendorTargets, setBulkVendorTargets] = useState<Record<string, string[]>>({});
  const [bulkEditActive, setBulkEditActive] = useState<'none' | 'activate' | 'deactivate'>('none');
  const [bulkEditPriceMode, setBulkEditPriceMode] = useState<'set' | 'increase' | 'decrease'>(
    'set',
  );
  const [bulkEditPriceValue, setBulkEditPriceValue] = useState('');
  const [bulkEditPriceRound, setBulkEditPriceRound] = useState('1000');
  const [bulkEditQuantity, setBulkEditQuantity] = useState('');
  const [bulkAttributeKey, setBulkAttributeKey] = useState('');
  const [bulkAttributeValue, setBulkAttributeValue] = useState('');
  const [bulkAttributeMultiple, setBulkAttributeMultiple] = useState(false);
  const [bulkEditPreview, setBulkEditPreview] = useState<VariantBulkPreviewItem[]>([]);
  const [bulkOperationId, setBulkOperationId] = useState<string | null>(null);
  const [bulkJob, setBulkJob] = useState<VariantBulkJobState | null>(null);
  const [bulkApplyReport, setBulkApplyReport] = useState<VariantBulkApplyReport | null>(null);
  const bulkPresetPayload: VariantBulkPresetPayload = useMemo(
    () => ({
      targets: bulkEditTargets,
      active: bulkEditActive,
      priceMode: bulkEditPriceMode,
      priceValue: bulkEditPriceValue,
      priceRound: bulkEditPriceRound,
      quantity: bulkEditQuantity,
      discountPercent: bulkDiscountPercent,
      discountFinalPrice: bulkDiscountFinalPrice,
      discountRoundTo: bulkDiscountRoundTo,
      discountLabel: bulkDiscountLabel,
      sync,
    }),
    [
      bulkDiscountFinalPrice,
      bulkDiscountLabel,
      bulkDiscountPercent,
      bulkDiscountRoundTo,
      bulkEditActive,
      bulkEditPriceMode,
      bulkEditPriceRound,
      bulkEditPriceValue,
      bulkEditQuantity,
      bulkEditTargets,
      sync,
    ],
  );
  const applyBulkPreset = useCallback((payload: Partial<VariantBulkPresetPayload>) => {
    setBulkEditTargets(['site']);
    setBulkEditActive(payload.active ?? 'none');
    setBulkEditPriceMode(payload.priceMode ?? 'set');
    setBulkEditPriceValue(payload.priceValue ?? '');
    setBulkEditPriceRound(payload.priceRound ?? '1000');
    setBulkEditQuantity(payload.quantity ?? '');
    setBulkDiscountPercent(payload.discountPercent ?? '');
    setBulkDiscountFinalPrice(payload.discountFinalPrice ?? '');
    setBulkDiscountRoundTo(payload.discountRoundTo ?? '1000');
    setBulkDiscountLabel(payload.discountLabel ?? '');
    setSync(false);
  }, []);
  const presets = useVariantBulkPresets({ payload: bulkPresetPayload, apply: applyBulkPreset });

  return {
    sync,
    setSync,
    bulkBusy,
    setBulkBusy,
    resyncReport,
    setResyncReport,
    bulkConfirm,
    setBulkConfirm,
    bulkDiscountOpen,
    setBulkDiscountOpen,
    bulkDiscountTargets,
    setBulkDiscountTargets,
    bulkDiscountPercent,
    setBulkDiscountPercent,
    bulkDiscountFinalPrice,
    setBulkDiscountFinalPrice,
    bulkDiscountMode,
    setBulkDiscountMode,
    bulkDiscountRoundTo,
    setBulkDiscountRoundTo,
    bulkDiscountLabel,
    setBulkDiscountLabel,
    bulkDiscountStartsAt,
    setBulkDiscountStartsAt,
    bulkDiscountEndsAt,
    setBulkDiscountEndsAt,
    bulkEditOpen,
    setBulkEditOpen,
    bulkEditTargets,
    setBulkEditTargets,
    bulkSiteTargets,
    setBulkSiteTargets,
    bulkVendorTargets,
    setBulkVendorTargets,
    bulkEditActive,
    setBulkEditActive,
    bulkEditPriceMode,
    setBulkEditPriceMode,
    bulkEditPriceValue,
    setBulkEditPriceValue,
    bulkEditPriceRound,
    setBulkEditPriceRound,
    bulkEditQuantity,
    setBulkEditQuantity,
    bulkAttributeKey,
    setBulkAttributeKey,
    bulkAttributeValue,
    setBulkAttributeValue,
    bulkAttributeMultiple,
    setBulkAttributeMultiple,
    bulkEditPreview,
    setBulkEditPreview,
    bulkOperationId,
    setBulkOperationId,
    bulkJob,
    setBulkJob,
    bulkApplyReport,
    setBulkApplyReport,
    bulkPresetPayload,
    ...presets,
  };
}
