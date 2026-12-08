'use client';

import { ArrowRight, Loader2, Save } from 'lucide-react';
import Link from 'next/link';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FormDescription, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Form, Field } from '@/components/hook-form';

import type { useCategorySaveController } from './save.category-save-controller';

type Model = ReturnType<typeof useCategorySaveController>;
type ErrorMap = Record<string, { message?: unknown } | undefined>;

function errorText(errors: ErrorMap, name: string): string | undefined {
  const message = errors[name]?.message;
  return typeof message === 'string' ? message : undefined;
}

const controlClass = 'h-11 rounded-lg';

export function renderCategorySave(model: Model) {
  const {
    productTypes,
    filteredParentOptions,
    methods,
    formError,
    isSubmitting,
    isEditing,
    onSubmit,
  } = model;
  const errors = methods.formState.errors as ErrorMap;

  return (
    <Form methods={methods} onSubmit={onSubmit}>
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <Button asChild variant="ghost" size="sm" className="mb-2 -ms-3">
              <Link href="/admin/catalog/categories">
                <ArrowRight className="size-4" aria-hidden />
                بازگشت به دسته‌بندی‌ها
              </Link>
            </Button>
            <p className="text-sm font-semibold text-muted-foreground">کاتالوگ پادیرا</p>
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {isEditing ? 'ویرایش دسته‌بندی' : 'دسته‌بندی جدید'}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-semibold">
              <Switch {...methods.register('isActive')} aria-label="فعال بودن دسته‌بندی" />
              فعال
            </label>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Save className="size-4" aria-hidden />
              )}
              ذخیره دسته‌بندی
            </Button>
          </div>
        </div>

        {formError ? (
          <Alert className="mb-5 border-destructive/30 bg-destructive/10 text-destructive">
            {formError}
          </Alert>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
          <Card className="shadow-none">
            <CardHeader className="border-b">
              <CardTitle>اطلاعات دسته‌بندی</CardTitle>
              <CardDescription>
                دسته‌بندی‌های اصلی و زیردسته‌های لوازم قنادی را از اینجا مدیریت کنید.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5 pt-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category-name">نام دسته‌بندی</Label>
                <Input
                  id="category-name"
                  {...methods.register('name')}
                  className={controlClass}
                  placeholder="مثلاً مواد اولیه کیک"
                  autoComplete="off"
                />
                <FormMessage>{errorText(errors, 'name')}</FormMessage>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category-slug">شناسه یکتا</Label>
                <Input
                  id="category-slug"
                  {...methods.register('slug')}
                  className={controlClass}
                  placeholder="cake-materials"
                  dir="ltr"
                  autoComplete="off"
                />
                <FormDescription>برای استفاده در URL</FormDescription>
                <FormMessage>{errorText(errors, 'slug')}</FormMessage>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category-product-type">نوع محصول مرتبط</Label>
                <select
                  id="category-product-type"
                  {...methods.register('productTypeId')}
                  className={`${controlClass} w-full border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30`}
                >
                  <option value="">ارث‌بری از والد</option>
                  {productTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
                <FormDescription>برای دسته‌بندی ریشه، انتخاب نوع محصول الزامی است.</FormDescription>
                <FormMessage>{errorText(errors, 'productTypeId')}</FormMessage>
              </div>

              <div className="space-y-2">
                <Label htmlFor="category-position">ترتیب نمایش</Label>
                <Input
                  id="category-position"
                  type="number"
                  min={0}
                  {...methods.register('position', {
                    setValueAs: (value: string) => (value === '' ? undefined : Number(value)),
                  })}
                  className={controlClass}
                  inputMode="numeric"
                />
                <FormMessage>{errorText(errors, 'position')}</FormMessage>
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="category-parent">دسته‌بندی والد</Label>
                <select
                  id="category-parent"
                  {...methods.register('parentId')}
                  className={`${controlClass} w-full border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30`}
                >
                  <option value="">بدون والد</option>
                  {filteredParentOptions.map((option) => (
                    <option
                      key={option.id}
                      value={option.id}
                      style={{ paddingInlineStart: `${option.depth * 1.25}rem` }}
                    >
                      {option.name}
                    </option>
                  ))}
                </select>
                <FormMessage>{errorText(errors, 'parentId')}</FormMessage>
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="category-seo-title">عنوان سئو</Label>
                <Input
                  id="category-seo-title"
                  {...methods.register('seoTitle')}
                  className={controlClass}
                  placeholder="خرید مواد اولیه و لوازم قنادی"
                />
                <FormMessage>{errorText(errors, 'seoTitle')}</FormMessage>
              </div>

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="category-seo-description">توضیح سئو</Label>
                <Textarea
                  id="category-seo-description"
                  {...methods.register('seoDescription')}
                  placeholder="توضیح کوتاه و کاربردی درباره این دسته‌بندی..."
                  className="min-h-28 rounded-lg"
                />
                <FormMessage>{errorText(errors, 'seoDescription')}</FormMessage>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-5">
            <Card className="shadow-none">
              <CardHeader className="border-b">
                <CardTitle>رسانهٔ دسته‌بندی</CardTitle>
                <CardDescription>تصویر و آیکون هماهنگ با هویت بصری پادیرا.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5 pt-6">
                <Field.UploadImage
                  name="imageId"
                  label="تصویر دسته‌بندی"
                  helperText="یک تصویر روشن و مرتبط با مواد یا ابزار قنادی انتخاب کنید."
                />
                <Field.UploadImage
                  name="mediaId"
                  label="آیکون دسته‌بندی"
                  helperText="آیکون ساده و بدون متن، با پس‌زمینه روشن انتخاب کنید."
                />
              </CardContent>
            </Card>

            <Card className="border-primary/20 bg-primary/5 shadow-none">
              <CardHeader>
                <CardTitle className="text-base">راهنمای دسته‌بندی</CardTitle>
                <CardDescription>
                  نام دسته را کوتاه و قابل جست‌وجو بنویسید؛ محصولات آماده بعداً توسط ادمین به آن
                  اضافه می‌شوند.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </main>
    </Form>
  );
}
