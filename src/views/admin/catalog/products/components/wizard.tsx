import { useVariantWizardController } from './wizard.variant-wizard-controller';
import { renderVariantWizard } from './wizard.variant-wizard-view';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogProps,
  DialogTitle,
  Divider,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import {
  UseFieldArrayAppend,
  UseFieldArrayRemove,
  useFormContext,
  useWatch,
} from 'react-hook-form';
import VariantFull from './variant-full';
import { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductFormValues, VariantFormValue } from '../save-types';

export type AttributeRecord = Record<string, unknown>;

export type ProductTypeOption = {
  id: string;
  name: string;
  version?: number;
  attributes: AttributeDef[];
};

export type Props = DialogProps & {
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
  ...props
}: Props) {
  const model = useVariantWizardController({
    open,
    onClose,
    PRICE_MODEL_OPTIONS,
    productType,
    variantAttributes,
    append,
    remove,
    ...props,
  });
  return renderVariantWizard(model);
}
