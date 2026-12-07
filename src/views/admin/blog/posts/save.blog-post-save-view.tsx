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
  Divider,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Form, Field } from '@/components/hook-form';
import type {
  BlogCategoryOption,
  BlogPostDTO,
  BlogPostSaveProps,
  BlogPostSeoDTO,
  BlogPostStatus,
} from './blog-post-types';
import { postFormSchema, type PostFormValues } from './blog-post-schema';
import {
  STATUS_OPTIONS,
  slugify,
  parseDateInput,
  parseJson,
  trimmed,
  buildDefaultValues,
} from './blog-post-helpers';

import type { useBlogPostSaveController } from './save.blog-post-save-controller';

type Model = ReturnType<typeof useBlogPostSaveController>;

export function renderBlogPostSave(model: Model) {
  const {
    defaultValues,
    categories,
    router,
    formError,
    setFormError,
    methods,
    handleSubmit,
    watch,
    setValue,
    isSubmitting,
    titleValue,
    statusValue,
    isEditing,
    categoryOptions,
    onSubmit,
  } = model;
  return (
    <Box sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack spacing={1}>
          <Typography variant="h4" fontWeight={800}>
            {isEditing ? `ویرایش نوشته «${defaultValues?.title ?? ''}»` : 'افزودن نوشته جدید'}
          </Typography>
          <Typography variant="body2" color="text.secondary" maxWidth={720}>
            برای تولید محتوای حرفه‌ای، عنوان جذاب، خلاصه دقیق و دسته‌بندی صحیح را در کنار محتوای
            کامل و سئوی مناسب تنظیم کنید.
          </Typography>
        </Stack>

        {formError && (
          <Alert severity="error" onClose={() => setFormError(null)}>
            {formError}
          </Alert>
        )}

        <Form methods={methods} onSubmit={onSubmit}>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <Stack spacing={3}>
                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="اطلاعات پایه نوشته"
                    subheader="عنوان، اسلاگ و دسته‌بندی نوشته را مشخص کنید."
                  />
                  <CardContent>
                    <Stack spacing={2.5}>
                      <Field.Text name="title" label="عنوان نوشته *" />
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
                            setValue('slug', slugify(titleValue ?? ''), {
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
                      <Field.Text
                        name="excerpt"
                        label="خلاصه نوشته"
                        helperText="حداکثر ۶۰۰ کاراکتر؛ در فهرست‌ها و پیش‌نمایش‌ها نمایش داده می‌شود."
                        multiline
                        minRows={3}
                      />
                      <Field.MultiSelect
                        name="categories"
                        label="دسته‌بندی‌ها"
                        options={categoryOptions}
                        placeholder="حداقل یک دسته انتخاب کنید"
                        chip
                        checkbox
                      />
                      <Field.Text
                        name="tags"
                        label="برچسب‌ها"
                        helperText="برچسب‌ها را با ویرگول (،) جدا کنید."
                      />
                    </Stack>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="محتوای نوشته"
                    subheader="از ساختار منظم، تیترهای مرتبط و لینک‌های داخلی برای بهبود تجربه کاربری استفاده کنید."
                  />
                  <CardContent>
                    <Field.Editor name="content" minHeight={320} />
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="تنظیمات سئو و متا"
                    subheader="برای بهبود نمایش در موتورهای جست‌وجو و شبکه‌های اجتماعی اطلاعات زیر را تکمیل کنید."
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
                      <Divider />
                      <Field.UploadImage
                        name="coverImageId"
                        label="تصویر شاخص نوشته"
                        helperText="شناسه تصویر موجود در گالری رسانه"
                      />
                      <Field.UploadImage
                        name="ogImageId"
                        label="تصویر OpenGraph"
                        helperText="شناسه تصویر برای اشتراک‌گذاری در شبکه‌های اجتماعی"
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

            <Grid size={{ xs: 12, lg: 4 }}>
              <Stack spacing={3}>
                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader
                    title="وضعیت انتشار"
                    subheader="وضعیت نمایش نوشته و تاریخ انتشار را مشخص کنید."
                  />
                  <CardContent>
                    <Stack spacing={2}>
                      <Field.Select name="status" label="وضعیت نوشته" fullWidth>
                        {STATUS_OPTIONS.map((option) => (
                          <MenuItem key={option.value} value={option.value}>
                            {option.label}
                          </MenuItem>
                        ))}
                      </Field.Select>
                      <Typography variant="body2" color="text.secondary">
                        {STATUS_OPTIONS.find((option) => option.value === statusValue)?.description}
                      </Typography>
                      <Divider />
                      <Field.JalaliDate
                        name="publishedAt"
                        label="تاریخ و ساعت انتشار"
                        withTime
                        helperText="در صورت خالی بودن، زمان انتشار بر اساس وضعیت تعیین می‌شود."
                      />
                    </Stack>
                  </CardContent>
                </Card>

                <Card variant="outlined" sx={{ borderRadius: 4 }}>
                  <CardHeader title="سایر تنظیمات" />
                  <CardContent>
                    <Stack spacing={2}>
                      <Field.Text
                        name="authorId"
                        label="شناسه نویسنده"
                        helperText="شناسه کاربر نویسنده (اختیاری)"
                      />
                    </Stack>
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
                        {isEditing ? 'ذخیره تغییرات' : 'انتشار نوشته'}
                      </Button>
                      <Button
                        type="button"
                        variant="outlined"
                        color="inherit"
                        onClick={() => router.push('/admin/blog/posts')}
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
