'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Form, Field } from '@/components/hook-form';
import {
  objectIdRegex,
  slugRegex,
  BlogCategoryOption,
  BlogCategorySeoDTO,
  BlogCategoryDTO,
  BlogCategorySaveProps,
  categoryFormSchema,
  CategoryFormValues,
  slugify,
  formatJson,
  parseJson,
  normalizeParentId,
  trimmed,
  buildDefaultValues,
} from './save';

import type { useBlogCategorySaveController } from './save.blog-category-save-controller';

type Model = ReturnType<typeof useBlogCategorySaveController>;

export function renderBlogCategorySave(model: Model) {
  const {
    defaultValues,
    categories,
    excludedParentIds,
    router,
    formError,
    setFormError,
    methods,
    handleSubmit,
    watch,
    isSubmitting,
    setValue,
    nameValue,
    isEditing,
    filteredParentOptions,
    onSubmit,
  } = model;
  return (
    <Box sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack spacing={1}>
          <Typography variant="h4" fontWeight={800}>
            {isEditing ? `ویرایش دسته «${defaultValues?.name ?? ''}»` : 'افزودن دسته جدید'}
          </Typography>
          <Typography variant="body2" color="text.secondary" maxWidth={640}>
            ساختار دسته‌بندی منظم به کاربران و موتورهای جست‌وجو کمک می‌کند محتوای وبلاگ را سریع‌تر
            پیدا کنند. با تعیین والد، اسلاگ مناسب و اطلاعات سئو، مسیر دسترسی به موضوعات را بهینه
            کنید.
          </Typography>
        </Stack>

        {formError && (
          <Alert severity="error" onClose={() => setFormError(null)}>
            {formError}
          </Alert>
        )}

        <Form methods={methods} onSubmit={onSubmit}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 8 }}>
              <Stack spacing={3}>
                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="اطلاعات پایه"
                    subheader="نام، اسلاگ و موقعیت دسته را مشخص کنید. اسلاگ در مسیر URL استفاده خواهد شد."
                  />
                  <CardContent>
                    <Stack spacing={2.5}>
                      <Field.Text name="name" label="عنوان دسته *" />
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.5}
                        alignItems={{ xs: 'stretch', sm: 'flex-end' }}
                      >
                        <Field.Text
                          name="slug"
                          label="اسلاگ *"
                          helperText="از حروف کوچک انگلیسی، اعداد و - استفاده کنید."
                        />
                        <IconButton
                          aria-label="ساخت اسلاگ"
                          onClick={() =>
                            setValue('slug', slugify(nameValue ?? ''), {
                              shouldDirty: true,
                              shouldValidate: true,
                            })
                          }
                          sx={{
                            alignSelf: 'flex-end',
                            mb: { sm: 0.5 },
                            bgcolor: 'var(--mui-palette-background-default)',
                            border: 1,
                            borderColor: 'divider',
                          }}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width={22}
                            height={22}
                            viewBox="0 0 24 24"
                          >
                            <path
                              fill="currentColor"
                              d="M12 2a7 7 0 0 1 7 7a7 7 0 0 1-1.2 3.95l4.125 4.124l-1.414 1.415l-4.125-4.125A7 7 0 1 1 12 2m0 2a5 5 0 1 0 0 10a5 5 0 0 0 0-10"
                            ></path>
                          </svg>
                        </IconButton>
                      </Stack>
                      <Field.Select name="parentId" label="دسته والد">
                        <MenuItem value="">بدون والد (سطح اول)</MenuItem>
                        {filteredParentOptions.map((option) => (
                          <MenuItem key={option.id} value={option.id}>
                            {'—'.repeat(option.depth)} {option.name}
                          </MenuItem>
                        ))}
                      </Field.Select>
                      <Field.Text
                        name="position"
                        label="اولویت نمایش"
                        type="number"
                        helperText="اعداد کوچکتر در ابتدا نمایش داده می‌شوند."
                      />
                    </Stack>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="تنظیمات سئو"
                    subheader="متا دیتا و تصویر پیش‌نمایش شبکه‌های اجتماعی را تنظیم کنید."
                  />
                  <CardContent>
                    <Stack spacing={2.5}>
                      <Field.Text
                        name="seoTitle"
                        label="عنوان سئو"
                        helperText="حداکثر ۱۶۰ کاراکتر"
                      />
                      <Field.Text
                        name="seoDescription"
                        label="توضیحات متا"
                        multiline
                        minRows={3}
                        helperText="حداکثر ۳۲۰ کاراکتر؛ در نتیجه‌های جست‌وجو نمایش داده می‌شود."
                      />
                      <Field.Text
                        name="canonical"
                        label="آدرس canonical"
                        helperText="در صورت وجود آدرس مرجع، آن را وارد کنید."
                      />
                      <Field.Switch
                        name="noindex"
                        label="عدم ایندکس توسط موتورهای جست‌وجو (noindex)"
                      />
                      <Field.UploadImage
                        name="ogImageId"
                        label="تصویر OpenGraph"
                        helperText="شناسه تصویر موجود در گالری رسانه (اختیاری)"
                      />
                      <Field.Text
                        name="jsonLd"
                        label="اسکیما (JSON-LD)"
                        multiline
                        minRows={6}
                        helperText="ساختار JSON-LD معتبر را وارد کنید."
                      />
                    </Stack>
                  </CardContent>
                </Card>
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, md: 4 }}>
              <Stack spacing={3}>
                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="وضعیت نمایش"
                    subheader="فعال بودن دسته، نمایش آن را در وبلاگ مشخص می‌کند."
                  />
                  <CardContent>
                    <Field.Switch name="isActive" label="دسته فعال باشد" />
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardContent>
                    <Stack spacing={1.5}>
                      <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        disabled={isSubmitting}
                        sx={{ borderRadius: 3, py: 1.25 }}
                        startIcon={
                          isSubmitting ? (
                            <CircularProgress size={18} color="inherit" sx={{ mr: 1 }} />
                          ) : null
                        }
                      >
                        {isEditing ? 'ذخیره تغییرات' : 'ایجاد دسته'}
                      </Button>
                      <Button
                        type="button"
                        variant="outlined"
                        color="inherit"
                        onClick={() => router.push('/admin/blog/categories')}
                        sx={{ borderRadius: 3 }}
                      >
                        انصراف
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Stack>
            </Grid>
          </Grid>
        </Form>
      </Stack>
    </Box>
  );
}
