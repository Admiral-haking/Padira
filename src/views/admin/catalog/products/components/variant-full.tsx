import { useVariantFullController } from './variant-full.variant-full-controller';
import { renderVariantFull } from './variant-full.variant-full-view';
import { Field } from '@/components/hook-form';
import { Box, Button, Divider, Grid, MenuItem, Stack, Typography } from '@mui/material';
import AttributeFields from './attribute-fields';

export type Option = { label: string; value: string };

export type Props = {
  index: number;
  PRICE_MODEL_OPTIONS: readonly [
    { readonly value: 'fixed'; readonly label: 'قیمت ثابت' },
    { readonly value: 'per_unit'; readonly label: 'بر اساس واحد' },
  ];
  UNIT_OPTIONS: Option[];
  hasOfferPreview: boolean;
  basePrice: number;
  discountedPrice: number;
  variantAttributes: any;
  offerEnabled: boolean;
  onDelete: VoidFunction;
  minimized?: boolean;
};
export default function VariantFull({
  onDelete,
  index,
  PRICE_MODEL_OPTIONS,
  UNIT_OPTIONS,
  basePrice,
  hasOfferPreview,
  discountedPrice,
  variantAttributes,
  offerEnabled,
  minimized = false,
}: Props) {
  const model = useVariantFullController({
    onDelete,
    index,
    PRICE_MODEL_OPTIONS,
    UNIT_OPTIONS,
    basePrice,
    hasOfferPreview,
    discountedPrice,
    variantAttributes,
    offerEnabled,
    minimized,
  });
  return renderVariantFull(model);
}
