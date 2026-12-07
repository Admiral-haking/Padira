import { CardHeader, Grid, MenuItem, Typography } from '@mui/material';

import { Field } from '@/components/hook-form';
import Product3DModelField from './product-3d-model-field';
import { STATUS_OPTIONS } from '../save-constants';
import type { CategoryOption, ProductTypeOption } from '../product-dto-types';

type SelectOption = {
  value: string;
  label: string;
};

type ProductSaveDetailsSectionProps = {
  productTypes: ProductTypeOption[];
  categories: CategoryOption[];
  bundleProductOptions: SelectOption[];
  selectedBundleProductIds?: string[];
};

export function ProductSaveDetailsSection({
  productTypes,
  categories,
  bundleProductOptions,
  selectedBundleProductIds,
}: ProductSaveDetailsSectionProps) {
  return (
    <>
      <CardHeader
        title="اطلاعات اصلی"
        subheader="جزئیات عمومی محصول را تکمیل کنید"
        action={<Field.Switch name="showInCart" label="نمایش در صفحه سبد خرید" />}
      />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Field.Select name="productTypeId" label="نوع محصول" required fullWidth>
            {productTypes.map((type) => (
              <MenuItem key={type.id} value={type.id}>
                {type.name}
              </MenuItem>
            ))}
          </Field.Select>
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Field.Select name="status" label="وضعیت" fullWidth>
            {STATUS_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Field.Select>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Field.MultiSelect
            name="categories"
            label="دسته‌بندی‌ها"
            options={categories.map((category) => ({
              value: category.id,
              label: category.name,
            }))}
            checkbox
            chip
            fullWidth
          />
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Field.MultiSelect
            name="bundleProductIds"
            label="باندل صریح / خرید مکمل"
            options={bundleProductOptions}
            chip
            fullWidth
            helperText="این کالاها در باکس خرید مکمل این محصول با اولویت نمایش داده می‌شوند."
          />
          {selectedBundleProductIds?.length ? (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ mt: 0.75, display: 'block' }}
            >
              {selectedBundleProductIds.length.toLocaleString('fa-IR')} کالای مکمل به‌صورت صریح
              انتخاب شده است.
            </Typography>
          ) : null}
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Field.Text name="title" label="عنوان" required fullWidth />
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Field.Text
            name="slug"
            label="شناسه یکتا"
            required
            fullWidth
            helperText="برای استفاده در URL"
          />
        </Grid>

        <Grid size={{ xs: 12, md: 3 }}>
          <Field.Text name="brand" label="برند" fullWidth />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Field.Text name="description" label="توضیحات" fullWidth multiline minRows={3} />
        </Grid>
        <Grid size={{ xs: 12 }}>
          <Product3DModelField />
        </Grid>
      </Grid>
    </>
  );
}
