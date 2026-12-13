'use client';

import { ArrowRight, LoaderCircle, WandSparkles, X } from 'lucide-react';

import { RHFUploadImage } from '@/components/hook-form/rhf-upload-image';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form } from '@/components/ui/form';
import { Separator } from '@/components/ui/separator';

import { BlogSelectField, BlogSwitchField, BlogTextField } from '../blog-form-fields';
import { slugify } from './save';
import type { useBlogCategorySaveController } from './save.blog-category-save-controller';

type Model = ReturnType<typeof useBlogCategorySaveController>;

export function renderBlogCategorySave(model: Model) {
  const {
    defaultValues,
    router,
    formError,
    setFormError,
    methods,
    isSubmitting,
    setValue,
    nameValue,
    isEditing,
    filteredParentOptions,
    onSubmit,
  } = model;

  const parentOptions = [
    { value: '', label: 'بدون والد (سطح اول)' },
    ...filteredParentOptions.map((option) => ({
      value: option.id,
      label: `${'—'.repeat(option.depth)} ${option.name}`,
    })),
  ];

  return (
    <main className="mx-auto w-full max-w-6xl space-y-7 px-4 py-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-primary">مرکز محتوای پادیرا</p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          {isEditing ? `ویرایش دسته «${defaultValues?.name ?? ''}»` : 'افزودن دسته جدید'}
        </h1>
        <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
          نام، مسیر، والد و اطلاعات نمایشی این دسته را مدیریت کنید.
        </p>
      </header>

      {formError ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <AlertTitle>ذخیره دسته انجام نشد</AlertTitle>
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
                <CardTitle>اطلاعات پایه</CardTitle>
                <CardDescription>
                  نام، اسلاگ و جایگاه این دسته را در ساختار وبلاگ مشخص کنید.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <BlogTextField name="name" label="عنوان دسته *" />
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
                      setValue('slug', slugify(nameValue ?? ''), {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                  >
                    <WandSparkles aria-hidden="true" />
                    ساخت اسلاگ
                  </Button>
                </div>
                <BlogSelectField
                  name="parentId"
                  label="دسته والد"
                  options={parentOptions}
                  placeholder="انتخاب دسته والد"
                />
                <BlogTextField
                  name="position"
                  label="اولویت نمایش"
                  type="number"
                  helperText="اعداد کوچک‌تر زودتر نمایش داده می‌شوند."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>تنظیمات سئو</CardTitle>
                <CardDescription>
                  اطلاعاتی را تنظیم کنید که در نتایج جست‌وجو و پیش‌نمایش شبکه‌های اجتماعی دیده
                  می‌شود.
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
                  label="جلوگیری از ایندکس این دسته"
                  helperText="این گزینه به موتورهای جست‌وجو می‌گوید صفحه را در نتایج نمایش ندهند."
                />
                <Separator />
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
                <CardTitle>وضعیت نمایش</CardTitle>
                <CardDescription>
                  فعال بودن دسته، نمایش آن را در وبلاگ کنترل می‌کند.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <BlogSwitchField name="isActive" label="دسته فعال باشد" />
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-3 pt-6">
                <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : null}
                  {isEditing ? 'ذخیره تغییرات' : 'ایجاد دسته'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="w-full"
                  onClick={() => router.push('/admin/blog/categories')}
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
