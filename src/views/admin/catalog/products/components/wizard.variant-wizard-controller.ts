import { useEffect, useState } from 'react';
import { ProductTypeOption, Props } from './wizard';
import type { ProductFormValues, VariantFormValue } from '../save-types';
import { useFormContext, useWatch } from 'react-hook-form';

export function useVariantWizardController({
  open,
  onClose,
  PRICE_MODEL_OPTIONS,
  productType,
  variantAttributes,
  append,
  remove,
  ...props
}: Props) {
  const { control } = useFormContext();

  const variantsWatch: VariantFormValue[] = useWatch({
    control,
    name: 'variants',
    defaultValue: [] as VariantFormValue[],
  });

  const STEPS_MAX = 7 + variantsWatch.length;

  const [step, setStep] = useState(1);

  const firstVariantDefaults: Partial<VariantFormValue> = { ...(variantsWatch[0] ?? {}) };
  delete firstVariantDefaults._id;
  delete firstVariantDefaults.sku;
  delete firstVariantDefaults.active;

  const [common, setCommon] = useState<Omit<VariantFormValue, '_id' | 'sku' | 'active'>>({
    priceModel: 'fixed',
    inventoryTracking: 'unit',
    priceUnit: 'unit',
    priceAmount: 100_000,
    inventoryLowStock: 5,
    attributeValues: {},
    mediaIds: [],
    offerEnabled: false,
    ...firstVariantDefaults,
  });

  const change = (field: string, value: any) => {
    setCommon((l) => ({ ...l, [field]: value }));
  };

  useEffect(() => {
    if (common.offerAmount) setCommon((l) => ({ ...l, offerEnabled: true }));
  }, [common.offerAmount]);

  useEffect(() => {
    if (step <= 7) return;

    const index = step - 8;

    if (variantsWatch[index]) return;

    const newVariant = {
      ...common,
      active: true,
      sku: `sku-${variantsWatch.length + 1}`,
      priceModel: common.priceModel ?? 'fixed',
      inventoryTracking: common.inventoryTracking ?? 'unit',
      offerEnabled: common.offerEnabled ?? false,
      attributeValues: {},
      mediaIds: [],
    };

    append(newVariant);
  }, [step]);

  useEffect(() => {
    if (open) return;
    setStep(1);
  }, [open]);

  const basePrice = Number(common?.priceAmount ?? 0);
  const offerAmount = common?.offerEnabled ? Number(common?.offerAmount ?? 0) : 0;
  const hasOfferPreview = Boolean(common?.offerEnabled) && basePrice > 0 && offerAmount >= 0;
  const discountedPrice = Math.max(0, basePrice - offerAmount);

  return {
    open,
    onClose,
    PRICE_MODEL_OPTIONS,
    productType,
    variantAttributes,
    append,
    remove,
    props,
    control,
    variantsWatch,
    STEPS_MAX,
    step,
    setStep,
    common,
    setCommon,
    change,
    basePrice,
    offerAmount,
    hasOfferPreview,
    discountedPrice,
  };
}
