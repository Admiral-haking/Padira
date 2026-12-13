'use client';

import { ArrowRight, LoaderCircle, WandSparkles, X } from 'lucide-react';

import { RHFEditor } from '@/components/hook-form/rhf-editor';
import { RHFJalaliDate } from '@/components/hook-form/rhf-jalali-date';
import { RHFUploadImage } from '@/components/hook-form/rhf-upload-image';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { Separator } from '@/components/ui/separator';

import {
  BlogCategoryMultiField,
  BlogSelectField,
  BlogSwitchField,
  BlogTextField,
} from '../blog-form-fields';
import { STATUS_OPTIONS, slugify } from './blog-post-helpers';
import type { useBlogPostSaveController } from './save.blog-post-save-controller';

type Model = ReturnType<typeof useBlogPostSaveController>;

export function renderBlogPostSave(model: Model) {
  const {
    defaultValues,
    router,
    formError,
    setFormError,
    methods,
    setValue,
    isSubmitting,
    titleValue,
    statusValue,
    isEditing,
    categoryOptions,
    onSubmit,
  } = model;

  return (
    <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-primary">مرکز محتوای پادیرا</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {isEditing ? `ویرایش نوشته «${defaultValues?.title ?? ''}»` : 'افزودن نوشته جدید'}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          نوشته را آماده کنید، دسته‌بندی و وضعیت انتشار را انتخاب کنید و اطلاعات سئو را تکمیل کنید.
        </p>
      </header>

      {formError ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <AlertTitle>ذخیره نوشته انجام نشد</AlertTitle>
              <AlertDescription>{formError}</AlertDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="-mt-1 text-destructive"
              aria-label="بستن پیام خطا"
              onClick={() => setFormError(null)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </Alert>
      ) : null}

      <Form {...methods}>
        <form
          onSubmit={onSubmit}
          className="grid gap-5 lg:grid-cols-[minmax(0,1.8fr)_minmax(18rem,1fr)]"
        >
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>اطلاعات پایه نوشته</CardTitle>
                <CardDescription>عنوان، مسیر و دسته‌بندی نوشته را مشخص کنید.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <BlogTextField name="title" label="عنوان نوشته *" />
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <BlogTextField
                      name="slug"
                      label="اسلاگ *"
                      helperText="از حروف کوچک انگلیسی، اعداد و خط‌تیره استفاده کنید."
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="shrink-0"
                    aria-label="ساخت اسلاگ از عنوان"
                    onClick={() =>
                      setValue('slug', slugify(titleValue ?? ''), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    <WandSparkles aria-hidden="true" />
                    ساخت اسلاگ
                  </Button>
                </div>
                <BlogTextField
                  name="excerpt"
                  label="خلاصه نوشته"
                  multiline
                  minRows={3}
                  maxLength={600}
                  helperText="حداکثر ۶۰۰ کاراکتر؛ در فهرست‌ها و پیش‌نمایش‌ها نمایش داده می‌شود."
                />
                <BlogCategoryMultiField
                  name="categories"
                  label="دسته‌بندی‌ها"
                  options={categoryOptions}
                  helperText="برای نمایش بهتر نوشته در وبلاگ، دسته‌های مرتبط را انتخاب کنید."
                />
                <BlogTextField
                  name="tags"
                  label="برچسب‌ها"
                  helperText="برچسب‌ها را با ویرگول از هم جدا کنید."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>محتوای نوشته</CardTitle>
                <CardDescription>
                  از تیترهای روشن، بخش‌بندی منظم و لینک‌های مرتبط استفاده کنید.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <RHFEditor name="content" minHeight={360} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>تنظیمات سئو و پیش‌نمایش</CardTitle>
                <CardDescription>
                  عنوان، توضیحات، تصویر اشتراک‌گذاری و داده ساختاریافته نوشته را وارد کنید.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <BlogTextField name="seoTitle" label="عنوان سئو" helperText="حداکثر ۱۶۰ کاراکتر" />
                <BlogTextField
                  name="seoDescription"
                  label="توضیحات متا"
                  multiline
                  minRows={3}
                  helperText="حداکثر ۳۲۰ کاراکتر"
                />
                <BlogTextField
                  name="canonical"
                  label="آدرس canonical"
                  helperText="در صورت وجود آدرس مرجع، آن را وارد کنید."
                />
                <BlogSwitchField
                  name="noindex"
                  label="جلوگیری از ایندکس این نوشته"
                  helperText="این گزینه نوشته را از نتایج موتورهای جست‌وجو خارج می‌کند."
                />
                <Separator />
                <RHFUploadImage
                  name="coverImageId"
                  label="تصویر شاخص نوشته"
                  helperText="تصویر اصلی که در فهرست وبلاگ نمایش داده می‌شود."
                />
                <RHFUploadImage
                  name="ogImageId"
                  label="تصویر OpenGraph"
                  helperText="تصویر پیش‌نمایش اشتراک‌گذاری در شبکه‌های اجتماعی"
                />
                <BlogTextField
                  name="jsonLd"
                  label="اسکیما (JSON-LD)"
                  multiline
                  minRows={7}
                  helperText="ساختار JSON-LD معتبر را وارد کنید."
                />
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            <Card>
              <CardHeader>
                <CardTitle>وضعیت انتشار</CardTitle>
                <CardDescription>وضعیت نمایش و زمان انتشار را مشخص کنید.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <BlogSelectField
                  name="status"
                  label="وضعیت نوشته"
                  options={STATUS_OPTIONS.map(({ value, label }) => ({ value, label }))}
                  placeholder="انتخاب وضعیت"
                />
                <p className="text-sm leading-6 text-muted-foreground">
                  {STATUS_OPTIONS.find((option) => option.value === statusValue)?.description}
                </p>
                <Separator />
                <RHFJalaliDate
                  name="publishedAt"
                  label="تاریخ و ساعت انتشار"
                  withTime
                  helperText="در صورت خالی بودن، زمان انتشار بر اساس وضعیت تعیین می‌شود."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>نویسنده</CardTitle>
                <CardDescription>شناسه نویسنده برای نمایش و ثبت داخلی.</CardDescription>
              </CardHeader>
              <CardContent>
                <BlogTextField
                  name="authorId"
                  label="شناسه نویسنده"
                  helperText="در صورت خالی بودن، نویسنده‌ای به نوشته متصل نمی‌شود."
                />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3 pt-6">
                <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : null}
                  {isEditing ? 'ذخیره تغییرات' : 'ایجاد نوشته'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() => router.push('/admin/blog/posts')}
                >
                  <ArrowRight aria-hidden="true" />
                  بازگشت به فهرست
                </Button>
              </CardContent>
            </Card>
          </aside>
        </form>
      </Form>
    </main>
  );
}
