'use client';

import { LoaderCircle, RotateCw } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form } from '@/components/hook-form';
import { Field } from '@/components/hook-form';
import { Separator } from '@/components/ui/separator';
import {
  PageNoindexField,
  PageStatusField,
  PageTextField,
} from './page-form-fields';
import { STATUS_OPTIONS, slugify } from './save';

import type { usePagesSaveViewController } from './save.pages-save-view-controller';

type Model = ReturnType<typeof usePagesSaveViewController>;

export function renderPagesSaveView(model: Model) {
  const {
    router,
    formError,
    loadingInitial,
    loadError,
    methods,
    setValue,
    watch,
    isSubmitting,
    isEditing,
    titleValue,
    onSubmit,
  } = model;

  const currentStatus = watch('status');
  const statusDescription = STATUS_OPTIONS.find((option) => option.value === currentStatus)?.description;

  return (
    <main className="mx-auto max-w-screen-2xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {isEditing ? 'ویرایش صفحه' : 'ایجاد صفحه جدید'}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            عنوان، محتوا و تنظیمات سئو صفحه را تنظیم کنید و در صورت لزوم وضعیت انتشار را تغییر دهید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => router.back()}>
            بازگشت
          </Button>
          <Button type="button" onClick={onSubmit} disabled={isSubmitting || loadingInitial}>
            {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
            {isEditing ? 'ذخیره تغییرات' : 'انتشار صفحه'}
          </Button>
        </div>
      </header>

      {formError && (
        <Alert className="border-destructive/40 bg-destructive/5 text-destructive">
          <AlertTitle>ذخیره صفحه انجام نشد</AlertTitle>
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      {loadError && (
        <Alert className="border-destructive/40 bg-destructive/5 text-destructive">
          <AlertTitle>بارگذاری صفحه انجام نشد</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      )}

      <div className="relative">
        <div
          aria-busy={loadingInitial}
          className={loadingInitial ? 'pointer-events-none opacity-60' : ''}
        >
          <Form methods={methods} onSubmit={onSubmit}>
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>اطلاعات صفحه</CardTitle>
                    <CardDescription>
                      عنوان و اسلاگ صفحه را مشخص کنید. می‌توانید اسلاگ را از عنوان بسازید.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <PageTextField name="title" label="عنوان صفحه *" />
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="min-w-0 flex-1">
                        <PageTextField
                          name="slug"
                          label="اسلاگ *"
                          dir="ltr"
                          description="از حروف کوچک انگلیسی، اعداد و - استفاده کنید."
                        />
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="shrink-0"
                        aria-label="ساخت اسلاگ از عنوان"
                        title="ساخت اسلاگ از عنوان"
                        onClick={() =>
                          setValue('slug', slugify(titleValue ?? ''), {
                            shouldValidate: true,
                            shouldDirty: true,
                          })
                        }
                      >
                        <RotateCw />
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>محتوای صفحه</CardTitle>
                    <CardDescription>
                      محتوا را با استفاده از ویرایشگر غنی وارد کنید.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Field.Editor
                      name="content"
                      minHeight={260}
                      helperText="برای ساختاردهی بهتر از عناوین، لیست‌ها و لینک‌ها استفاده کنید."
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>تنظیمات سئو و متا</CardTitle>
                    <CardDescription>
                      برای بهبود سئو و پیش‌نمایش در شبکه‌های اجتماعی اطلاعات زیر را تکمیل کنید.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <PageTextField
                      name="seoTitle"
                      label="عنوان سئو"
                      description="حداکثر ۱۲۰ کاراکتر"
                    />
                    <PageTextField
                      name="seoDescription"
                      label="توضیحات متا"
                      multiline
                      rows={3}
                      description="حداکثر ۳۲۰ کاراکتر؛ در نتیجه‌های جست‌وجو نمایش داده می‌شود"
                    />
                    <PageTextField
                      name="canonical"
                      label="آدرس canonical"
                      type="url"
                      dir="ltr"
                      description="در صورت وجود آدرس مرجع، آن را وارد کنید."
                    />
                    <PageNoindexField />
                    <Separator />
                    <Field.UploadImage
                      name="ogImageId"
                      label="تصویر OpenGraph"
                      helperText="تصویرِ بارگذاری‌شده در گالری رسانه (اختیاری)"
                    />
                    <PageTextField
                      name="jsonLd"
                      label="اسکیما (JSON-LD)"
                      multiline
                      rows={6}
                      dir="ltr"
                      description="ساختار JSON-LD معتبر را وارد کنید."
                    />
                  </CardContent>
                </Card>
              </div>

              <aside className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle>وضعیت انتشار</CardTitle>
                    <CardDescription>
                      وضعیت صفحه را مشخص کنید و در صورت نیاز تاریخ انتشار را تنظیم کنید.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    <PageStatusField options={STATUS_OPTIONS} />
                    {statusDescription ? (
                      <p className="text-sm text-muted-foreground">{statusDescription}</p>
                    ) : null}
                    <Separator />
                    <Field.JalaliDate
                      name="publishedAt"
                      label="تاریخ انتشار"
                      withTime
                      fullWidth
                      helperText="در صورت خالی بودن و انتشار فوری، تاریخ فعلی ثبت می‌شود."
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>راهنما</CardTitle>
                    <CardDescription>چند نکته برای آماده‌سازی صفحه</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc space-y-3 pe-5 text-sm text-muted-foreground">
                      <li>برای صفحات حساس از اسلاگ واضح و کوتاه استفاده کنید.</li>
                      <li>توضیحات متای جذاب با کلیدواژه‌های اصلی بنویسید.</li>
                      <li>پیش از انتشار، نمایش محتوا در سایت را بازبینی کنید.</li>
                    </ul>
                  </CardContent>
                </Card>
              </aside>
            </div>
          </Form>
        </div>

        {loadingInitial && (
          <div
            role="status"
            className="absolute inset-0 z-10 grid place-items-center rounded-xl bg-background/50 backdrop-blur-[1px]"
          >
            <span className="inline-flex items-center gap-2 rounded-lg border bg-card px-4 py-3 text-sm shadow-sm">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              در حال بارگذاری صفحه...
            </span>
          </div>
        )}
      </div>
    </main>
  );
}
