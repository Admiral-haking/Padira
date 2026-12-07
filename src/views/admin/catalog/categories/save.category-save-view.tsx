'use client';
import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Grid,
  Stack,
  Typography,
  MenuItem,
  Container,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { toast } from 'sonner';
import { useRouter, useSearchParams } from 'next/navigation';
import type { CategorySchema } from '@/business/model-access/catalog/Category';
import { slugSchema } from '@/catalog/validation/sharedSchemas';
import { Form, Field } from '@/components/hook-form';
import {
  objectIdRegex,
  CategoryDTO,
  CategoryOption,
  ProductTypeOption,
  CategoryFormValues,
  CategorySaveProps,
  categoryFormSchema,
  buildDefaultValues,
  normalizeParentId,
  normalizeProductTypeId,
  trimmed,
} from './save';

import type { useCategorySaveController } from './save.category-save-controller';

type Model = ReturnType<typeof useCategorySaveController>;

export function renderCategorySave(model: Model) {
  const {
    defaultValues,
    categories,
    excludedParentIds,
    productTypes,
    searchParams,
    router,
    formError,
    setFormError,
    parentId,
    filteredParentOptions,
    methods,
    handleSubmit,
    reset,
    isSubmitting,
    isEditing,
    onSubmit,
  } = model;
  return (
    <Container maxWidth="lg">
      <Form methods={methods} onSubmit={onSubmit}>
        <Box sx={{ py: 4 }}>
          <Stack gap={3}>
            <Stack direction="row" gap={1}>
              <Typography variant="h4">
                {isEditing ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}
              </Typography>
              <Box flex="1 1 auto" />
              <Field.Switch name="isActive" label="فعال" />
              <Button
                type="submit"
                variant="contained"
                disabled={isSubmitting}
                startIcon={isSubmitting ? <CircularProgress size={20} /> : null}
              >
                ذخیره دسته‌بندی
              </Button>
            </Stack>
            {formError && <Alert severity="error">{formError}</Alert>}

            <Stack gap={3}>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Field.Text name="name" label="نام" required fullWidth />
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <Field.Text
                    name="slug"
                    label="شناسه یکتا"
                    helperText="برای استفاده در URL"
                    required
                    fullWidth
                  />
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Field.Select
                    name="productTypeId"
                    label="نوع محصول مرتبط"
                    fullWidth
                    helperText="اگر مقداری انتخاب نشود، نوع محصول از والد ارث‌بری می‌شود."
                  >
                    <MenuItem value="">ارث‌بری از والد</MenuItem>
                    {productTypes.map((type) => (
                      <MenuItem key={type.id} value={type.id}>
                        {type.name}
                      </MenuItem>
                    ))}
                  </Field.Select>
                </Grid>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Field.Text name="position" label="ترتیب نمایش" type="number" fullWidth />
                </Grid>

                <Grid size={{ xs: 12, md: 4 }}>
                  <Field.Select name="parentId" label="والد" fullWidth>
                    <MenuItem value="">بدون والد</MenuItem>
                    {filteredParentOptions.map((option) => (
                      <MenuItem key={option.id} value={option.id} sx={{ pl: option.depth * 2 }}>
                        {option.name}
                      </MenuItem>
                    ))}
                  </Field.Select>
                </Grid>

                <Grid size={{ xs: 12 }}>
                  <Field.Text name="seoTitle" label="عنوان سئو" fullWidth />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Field.Text
                    name="seoDescription"
                    label="توضیح سئو"
                    multiline
                    minRows={3}
                    fullWidth
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <Field.UploadImage
                    name="imageId"
                    label="تصویر دسته‌بندی"
                    helperText="در صورت نیاز تصویر مناسبی برای این دسته‌بندی بارگذاری کنید"
                  />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                  <Field.UploadImage
                    name="mediaId"
                    label="آیکون دسته‌بندی"
                    helperText="پرامپت پیشنهادی برای ساخت ست هماهنگ: آیکون مینیمال فروشگاهی برای دسته‌بندی [نام دسته]، نمای روبه‌رو، محصول کامل بدون برش، پس‌زمینه روشن خاکستری بسیار ملایم، خطوط تمیز مشکی/ذغالی با یک accent نارنجی سوخته هماهنگ با سایت، بدون متن، بدون لوگو، بدون سایه سنگین، تصویر مربع ۱۰۲۴×۱۰۲۴، خروجی PNG."
                  />
                </Grid>
              </Grid>
            </Stack>
          </Stack>
        </Box>
      </Form>
    </Container>
  );
}
