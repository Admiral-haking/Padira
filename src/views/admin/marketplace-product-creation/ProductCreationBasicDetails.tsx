'use client';

import { Box, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import type { ProductCreationPlatform } from './use-product-creation-form-state';
import { ProductCreationBasalamPricing } from './ProductCreationBasalamPricing';
import { ProductCreationDigikalaDetails } from './ProductCreationDigikalaDetails';
import type {
  PackageDimensions,
  ProductCreationBasicDetailsProps,
} from './ProductCreationBasicDetails.types';

export type {
  PackageDimensions,
  ProductCreationBasicDetailsProps,
} from './ProductCreationBasicDetails.types';

export type ProductCreationDetailsView = {
  showMarketplaceDetails: boolean;
  showBasalamPricing: boolean;
  showModelField: boolean;
  primaryFields: readonly string[];
};

export function getProductCreationDetailsView(
  platform: ProductCreationPlatform,
): ProductCreationDetailsView {
  return {
    showMarketplaceDetails: platform === 'digikala',
    showBasalamPricing: platform === 'basalaam',
    showModelField: platform === 'digikala',
    primaryFields:
      platform === 'digikala' ? ['name', 'model', 'description'] : ['name', 'description'],
  };
}

export function ProductCreationBasicDetails({
  platform,
  name,
  onNameChange,
  model,
  onModelChange,
  saleType,
  onSaleTypeChange,
  identityType,
  onIdentityTypeChange,
  isIranian,
  onIranianChange,
  fake,
  onFakeChange,
  packageDimensions,
  onPackageDimensionsChange,
  description,
  onDescriptionChange,
  advantages,
  onAdvantagesChange,
  disadvantages,
  onDisadvantagesChange,
  basalamPricing,
  onBasalamPricingChange,
  loading = false,
}: ProductCreationBasicDetailsProps) {
  const view = getProductCreationDetailsView(platform);

  return (
    <Card variant="outlined">
      <CardContent sx={{ p: { xs: 1.5, md: 2.5 } }}>
        <Stack spacing={2}>
          <Box>
            <Typography variant="h6" fontWeight={800}>
              ۳. اطلاعات اصلی محصول
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              فقط اطلاعاتی را وارد کنید که برای مقصد انتخابی لازم است؛ جزئیات تخصصی پایین‌تر اختیاری
              و قابل بازکردن هستند.
            </Typography>
          </Box>

          <TextField
            id="name"
            label="نام محصول"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            fullWidth
            required
            disabled={loading}
          />
          {view.showModelField ? (
            <TextField
              id="model"
              label="مدل کالا"
              value={model}
              onChange={(event) => onModelChange(event.target.value)}
              fullWidth
              required
              disabled={loading}
              helperText="برای ثبت محصول در دیجی‌کالا الزامی است."
            />
          ) : null}
          <TextField
            id="description"
            label="توضیحات محصول"
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            multiline
            minRows={4}
            fullWidth
            disabled={loading}
            helperText="راهنمای سایز و ویژگی‌های واریانت در مرحلهٔ بعد تکمیل می‌شوند."
          />
          {view.showBasalamPricing ? (
            <ProductCreationBasalamPricing
              value={basalamPricing}
              onChange={onBasalamPricingChange}
              loading={loading}
            />
          ) : null}
          {view.showMarketplaceDetails ? (
            <ProductCreationDigikalaDetails
              saleType={saleType}
              onSaleTypeChange={onSaleTypeChange}
              identityType={identityType}
              onIdentityTypeChange={onIdentityTypeChange}
              isIranian={isIranian}
              onIranianChange={onIranianChange}
              fake={fake}
              onFakeChange={onFakeChange}
              packageDimensions={packageDimensions}
              onPackageDimensionsChange={onPackageDimensionsChange}
              advantages={advantages}
              onAdvantagesChange={onAdvantagesChange}
              disadvantages={disadvantages}
              onDisadvantagesChange={onDisadvantagesChange}
              loading={loading}
            />
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
