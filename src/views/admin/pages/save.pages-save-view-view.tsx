'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  CircularProgress,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Form, Field } from '@/components/hook-form';
import {
  PageStatus,
  STATUS_OPTIONS,
  objectIdRegex,
  slugRegex,
  pageFormSchema,
  PageFormValues,
  PageSeoDTO,
  PageDTO,
  PagesSaveProps,
  formatDateTimeInput,
  parseDateInput,
  formatJson,
  parseJson,
  slugify,
  buildDefaultValues,
} from './save';

import type { usePagesSaveViewController } from './save.pages-save-view-controller';

type Model = ReturnType<typeof usePagesSaveViewController>;

export function renderPagesSaveView(model: Model) {
  const {
    pageId,
    router,
    formError,
    setFormError,
    loadingInitial,
    setLoadingInitial,
    loadError,
    setLoadError,
    methods,
    handleSubmit,
    reset,
    setValue,
    watch,
    isSubmitting,
    isEditing,
    titleValue,
    onSubmit,
  } = model;
  return (
    <Box sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
        >
          <div>
            <Typography variant="h4" fontWeight={800}>
              {isEditing ? 'ویرایش صفحه' : 'ایجاد صفحه جدید'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              عنوان، محتوا و تنظیمات سئو صفحه را تنظیم کنید و در صورت لزوم وضعیت انتشار را تغییر
              دهید.
            </Typography>
          </div>
          <Stack direction="row" spacing={1.5}>
            <Button variant="outlined" color="inherit" onClick={() => router.back()}>
              بازگشت
            </Button>
            <Button
              variant="contained"
              onClick={onSubmit}
              disabled={isSubmitting || loadingInitial}
              startIcon={isSubmitting ? <CircularProgress size={18} /> : null}
            >
              {isEditing ? 'ذخیره تغییرات' : 'انتشار صفحه'}
            </Button>
          </Stack>
        </Stack>

        {formError && <Alert severity="error">{formError}</Alert>}
        {loadError && <Alert severity="error">{loadError}</Alert>}

        <Box sx={{ position: 'relative' }}>
          <Box
            sx={{
              pointerEvents: loadingInitial ? 'none' : 'auto',
              opacity: loadingInitial ? 0.5 : 1,
            }}
          >
            <Form methods={methods} onSubmit={onSubmit}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 8 }}>
                  <Stack spacing={3}>
                    <Card>
                      <CardHeader
                        title="اطلاعات صفحه"
                        subheader="عنوان و اسلاگ صفحه را مشخص کنید. برای تولید خودکار اسلاگ می‌توانید از دکمه تبدیل استفاده کنید."
                      />
                      <CardContent>
                        <Stack spacing={2}>
                          <Field.Text name="title" label="عنوان صفحه *" fullWidth />
                          <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1.5}
                            alignItems={{ xs: 'stretch', sm: 'flex-end' }}
                          >
                            <Field.Text
                              name="slug"
                              label="اسلاگ *"
                              fullWidth
                              helperText="از حروف کوچک انگلیسی، اعداد و - استفاده کنید."
                            />
                            <IconButton
                              aria-label="ساخت اسلاگ"
                              onClick={() =>
                                setValue('slug', slugify(titleValue ?? ''), {
                                  shouldValidate: true,
                                  shouldDirty: true,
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
                                  d="M17.657 6.343a8 8 0 1 0 0 11.314A8 8 0 0 0 17.657 6.343M16.243 16.95a6 6 0 1 1 0-8.486a6 6 0 0 1 0 8.487m-1.414-6.364l-4.95 4.95l-1.414-1.414l4.95-4.95z"
                                ></path>
                              </svg>
                            </IconButton>
                          </Stack>
                        </Stack>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader
                        title="محتوای صفحه"
                        subheader="محتوا را با استفاده از ویرایشگر غنی وارد کنید."
                      />
                      <CardContent>
                        <Field.Editor
                          name="content"
                          minHeight={260}
                          helperText="برای ساختاردهی بهتر از عناوین، لیست‌ها و لینک‌ها استفاده کنید."
                        />
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader
                        title="تنظیمات سئو و متا"
                        subheader="برای بهبود سئو و پیش‌نمایش در شبکه‌های اجتماعی اطلاعات زیر را تکمیل کنید."
                      />
                      <CardContent>
                        <Stack spacing={2.5}>
                          <Field.Text
                            name="seoTitle"
                            label="عنوان سئو"
                            helperText="حداکثر ۱۲۰ کاراکتر"
                            fullWidth
                          />
                          <Field.Text
                            name="seoDescription"
                            label="توضیحات متا"
                            helperText="حداکثر ۳۲۰ کاراکتر؛ در نتیجه‌های جست‌وجو نمایش داده می‌شود"
                            fullWidth
                            multiline
                            minRows={3}
                          />
                          <Field.Text
                            name="canonical"
                            label="آدرس canonical"
                            helperText="در صورت وجود آدرس مرجع، آن را وارد کنید"
                            fullWidth
                          />
                          <Field.Switch
                            name="noindex"
                            label="عدم ایندکس توسط موتورهای جست‌وجو (noindex)"
                          />
                          <Divider />
                          <Field.UploadImage
                            name="ogImageId"
                            label="شناسه تصویر OpenGraph"
                            helperText="شناسه تصویرِ بارگذاری‌شده در گالری رسانه (اختیاری)"
                          />
                          <Field.Text
                            name="jsonLd"
                            label="اسکیما (JSON-LD)"
                            fullWidth
                            multiline
                            minRows={6}
                            helperText="ساختار JSON-LD معتبر را وارد کنید"
                          />
                        </Stack>
                      </CardContent>
                    </Card>
                  </Stack>
                </Grid>

                <Grid size={{ xs: 12, md: 4 }}>
                  <Stack spacing={3}>
                    <Card>
                      <CardHeader
                        title="وضعیت انتشار"
                        subheader="وضعیت صفحه را مشخص کنید و در صورت نیاز تاریخ انتشار را تنظیم کنید."
                      />
                      <CardContent>
                        <Stack spacing={2}>
                          <Field.Select name="status" label="وضعیت" fullWidth>
                            {STATUS_OPTIONS.map((option) => (
                              <MenuItem key={option.value} value={option.value}>
                                {option.label}
                              </MenuItem>
                            ))}
                          </Field.Select>
                          <Typography variant="body2" color="text.secondary">
                            {
                              STATUS_OPTIONS.find((option) => option.value === watch('status'))
                                ?.description
                            }
                          </Typography>
                          <Divider />
                          <Field.JalaliDate
                            name="publishedAt"
                            label="تاریخ انتشار"
                            withTime
                            fullWidth
                            helperText="در صورت خالی بودن و انتشار فوری، تاریخ فعلی ثبت می‌شود."
                          />
                        </Stack>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader title="راهنما" />
                      <CardContent>
                        <Stack spacing={1.5}>
                          <Typography variant="subtitle2">پیشنهادها</Typography>
                          <Typography variant="body2" color="text.secondary">
                            • برای صفحات حساس از اسلاگ واضح و کوتاه استفاده کنید.
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            • از توضیحات متا جذاب با کلیدواژه‌های اصلی بهره ببرید.
                          </Typography>
                          <Typography variant="body2" color="text.secondary">
                            • در صورت انتشار، محتوای صفحه را مجدداً بازبینی کنید تا از نمایش صحیح در
                            سایت مطمئن شوید.
                          </Typography>
                        </Stack>
                      </CardContent>
                    </Card>
                  </Stack>
                </Grid>
              </Grid>
            </Form>
          </Box>
          {loadingInitial && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CircularProgress size={32} />
            </Box>
          )}
        </Box>
      </Stack>
    </Box>
  );
}
