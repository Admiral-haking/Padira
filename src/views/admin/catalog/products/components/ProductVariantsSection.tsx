'use client';

import AddRounded from '@mui/icons-material/AddRounded';
import { Button, Stack } from '@mui/material';
import type { FieldArrayWithId, UseFieldArrayAppend, UseFieldArrayRemove } from 'react-hook-form';
import Orderly from '@/components/orderly';
import VariantFull from './variant-full';
import VariantWizard from './wizard';
import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductTypeOption } from '../product-dto-types';
import type { ProductFormValues, VariantFormValue } from '../save-types';
import { formatAttributeDisplayValue } from '../product-normalizers';
import { createEmptyVariant } from '../save-form-helpers';
import { PRICE_MODEL_OPTIONS, UNIT_OPTIONS } from '../save-constants';

type VariantField = FieldArrayWithId<ProductFormValues, 'variants', 'id'>;

type Props = {
  productType?: ProductTypeOption;
  variantAttributes: AttributeDef[];
  variantFields: VariantField[];
  variantsWatch: VariantFormValue[];
  append: UseFieldArrayAppend<ProductFormValues, 'variants'>;
  remove: UseFieldArrayRemove;
  onOpenOfferDialog: () => void;
  onOpenWizard: () => void;
};

export default function ProductVariantsSection({
  productType,
  variantAttributes,
  variantFields,
  variantsWatch,
  append,
  remove,
  onOpenOfferDialog,
  onOpenWizard,
}: Props) {
  return (
    <Orderly mountChildrenOnOpen buttonProps={{ children: 'واریانت‌ها', variant: 'contained' }}>
      <Stack direction="row" justifyContent="space-between">
        <Button sx={{ display: 'none' }} variant="contained" onClick={onOpenWizard}>
          جادوگر واریانت
        </Button>
        <Button variant="outlined" onClick={onOpenOfferDialog}>
          اعمال تخفیف درصدی روی همه واریانت‌ها
        </Button>
      </Stack>
      <VariantWizard
        open={false}
        onClose={onOpenWizard}
        PRICE_MODEL_OPTIONS={PRICE_MODEL_OPTIONS}
        productType={productType}
        variantAttributes={variantAttributes}
        append={append}
        remove={remove}
      />
      <Stack gap={1} direction="row" alignItems="center" flexWrap="wrap" sx={{ mt: 2 }}>
        {variantFields.map((field, index) => {
          const variantValue = variantsWatch[index];
          const basePrice = Number(variantValue?.priceAmount ?? 0);
          const offerAmount = variantValue?.offerEnabled
            ? Number(variantValue.offerAmount ?? 0)
            : 0;
          const hasOfferPreview =
            Boolean(variantValue?.offerEnabled) && basePrice > 0 && offerAmount >= 0;
          const discountedPrice = Math.max(0, basePrice - offerAmount);
          const label = (productType?.attributes ?? [])
            .filter((attribute) => attribute.variant)
            .map((attribute) => {
              const value = variantValue?.attributeValues?.[attribute.key];
              return value
                ? `${attribute.label}: ${formatAttributeDisplayValue(attribute, value)}`
                : false;
            })
            .filter(Boolean)
            .join(' | ');
          return (
            <Orderly
              key={field.id}
              mountChildrenOnOpen
              buttonProps={{
                children: label || field.sku || `واریانت ${index + 1}`,
                variant: 'contained',
              }}
            >
              <VariantFull
                PRICE_MODEL_OPTIONS={PRICE_MODEL_OPTIONS}
                UNIT_OPTIONS={UNIT_OPTIONS as any}
                basePrice={basePrice}
                discountedPrice={discountedPrice}
                hasOfferPreview={hasOfferPreview}
                index={index}
                variantAttributes={variantAttributes}
                offerEnabled={Boolean(field.offerEnabled)}
                onDelete={() => remove(index)}
              />
            </Orderly>
          );
        })}
        <Button
          type="button"
          variant="outlined"
          startIcon={<AddRounded />}
          onClick={() => append(createEmptyVariant(variantAttributes))}
        >
          افزودن واریانت جدید
        </Button>
      </Stack>
    </Orderly>
  );
}
