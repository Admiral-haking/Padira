import { useVariantWizardController } from './wizard.variant-wizard-controller';
import { VariantWizardView } from './wizard.variant-wizard-view';
import type { UseFieldArrayAppend, UseFieldArrayRemove } from 'react-hook-form';
import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductFormValues, VariantFormValue } from '../save-types';

export type AttributeRecord = Record<string, unknown>;

export type ProductTypeOption = {
  id: string;
  name: string;
  version?: number;
  attributes: AttributeDef[];
};

export type Props = {
  open: boolean;
  onClose?: () => void;
  append: UseFieldArrayAppend<ProductFormValues, 'variants'>;
  remove: UseFieldArrayRemove;
  variantAttributes: AttributeDef[];
  productType: ProductTypeOption | undefined;
  PRICE_MODEL_OPTIONS: readonly [
    { readonly value: 'fixed'; readonly label: 'قیمت ثابت' },
    { readonly value: 'per_unit'; readonly label: 'بر اساس واحد' },
  ];
};

export const UNIT_OPTIONS = [
  { value: 'unit', label: 'عدد' },
  { value: 'pair', label: 'جفت' },
  { value: 'kg', label: 'کیلوگرم' },
  { value: 'g', label: 'گرم' },
  { value: 'lb', label: 'پوند' },
  { value: 'oz', label: 'اونس' },
  { value: 'l', label: 'لیتر' },
  { value: 'ml', label: 'میلی‌لیتر' },
] as const;

export default function VariantWizard({
  open,
  onClose,
  PRICE_MODEL_OPTIONS,
  productType,
  variantAttributes,
  append,
  remove,
}: Props) {
  const model = useVariantWizardController({
    open,
    onClose,
    PRICE_MODEL_OPTIONS,
    productType,
    variantAttributes,
    append,
    remove,
  });
  return <VariantWizardView model={model} />;
}
