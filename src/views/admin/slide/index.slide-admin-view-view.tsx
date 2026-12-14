'use client';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { toast } from 'sonner';
import { Copy, LoaderCircle, Pencil, Trash2 } from 'lucide-react';
import { Alert, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { Form, Field } from '@/components/hook-form';
import Splash from '@/components/splash';
import {
  DEFAULT_SLIDE_DEVICE,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICES,
  SLIDE_DEVICE_KEYS,
  SLIDE_PLACEMENTS,
  SLIDE_PLACEMENT_KEYS,
  formatDate,
  renderPreview,
} from './index';

import type { useSlideAdminViewController } from './index.slide-admin-view-controller';

type Model = ReturnType<typeof useSlideAdminViewController>;

export function renderSlideAdminView(model: Model) {
  const {
    formError,
    setFormError,
    deletingId,
    setDeletingId,
    error,
    isLoading,
    mutate,
    methods,
    handleSubmit,
    isSubmitting,
    slides,
    onSubmit,
    activePlacement,
    activeDevice,
    showsDesktopField,
    showsMobileField,
    mobileFieldRequired,
    copyPrompt,
    editingId,
    startEdit,
    cancelEdit,
    togglingId,
    toggleActive,
  } = model;

  if (isLoading) return <Splash />;

  if (error) {
    const message = error instanceof Error ? error.message : 'خطا در دریافت اسلایدها';
    return (
      <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
        {message}
      </Alert>
    );
  }

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('آیا از حذف این اسلاید مطمئن هستید؟');
    if (!confirmed) return;

    setDeletingId(id);
    setFormError(null);
    try {
      const response = await axiosRequest(`/api/slides/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });

      const result = await safeJson<{ ok?: boolean }>(response);
      if (!response.ok || !result.ok) {
        throw new Error(result.error || 'حذف اسلاید با خطا مواجه شد');
      }

      toast.success('اسلاید حذف شد.');
      if (editingId === id) cancelEdit();
      await mutate(
        (current) => ({
          ...current,
          data: (current?.data ?? []).filter((slide) => slide.id !== id),
        }),
        true,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'حذف اسلاید با خطا مواجه شد';
      setFormError(message);
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div dir="rtl" className="w-full min-w-0 space-y-6 overflow-hidden py-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">اسلایدها</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          بنرهای فروشگاه را برای جایگاه‌های مختلف و نمایش دسکتاپ یا موبایل مدیریت کنید.
        </p>
      </div>

      {formError ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          {formError}
        </Alert>
      ) : null}

      <Form methods={methods} onSubmit={onSubmit}>
        <Card id="slide-editor" className="min-w-0 scroll-mt-4 overflow-hidden [&_*]:break-words">
          <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <CardTitle>{editingId ? 'ویرایش اسلاید' : 'اسلاید جدید'}</CardTitle>
              <CardDescription>
                {editingId
                  ? 'در حال ویرایش یک اسلاید موجود هستید. برای ساخت اسلاید تازه، «انصراف از ویرایش» را بزنید.'
                  : 'دسکتاپ و موبایل می‌توانند اسلایدهای جدا داشته باشند؛ لازم نیست هر اسلاید هر دو نسخه را داشته باشد.'}
              </CardDescription>
            </div>
            {editingId ? (
              <Button type="button" size="sm" variant="outline" onClick={cancelEdit}>
                انصراف از ویرایش
              </Button>
            ) : null}
          </CardHeader>

          <CardContent className="space-y-4 pt-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field.Select name="placement" label="جایگاه نمایش *" fullWidth>
                {SLIDE_PLACEMENT_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {SLIDE_PLACEMENTS[key].label}
                  </option>
                ))}
              </Field.Select>

              {/* One placement can have different artwork and rotation on each viewport. */}
              <Field.Select
                name="device"
                label="نمایش در *"
                fullWidth
                helperText={activeDevice.hint}
              >
                {SLIDE_DEVICE_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {SLIDE_DEVICES[key].label}
                  </option>
                ))}
              </Field.Select>

              <Alert className="border-sky-200 bg-sky-50 text-sky-950 md:col-span-2">
                <AlertTitle>ابعاد پیشنهادی برای «{activePlacement.label}»</AlertTitle>
                <div className="space-y-1 text-sm">
                  <p>
                    دسکتاپ: {activePlacement.desktop} — موبایل: {activePlacement.mobile}
                  </p>
                  <p className="text-sky-900/80">
                    حداقل وضوح: دسکتاپ {activePlacement.minDesktopSize[0]}×
                    {activePlacement.minDesktopSize[1]} — موبایل {activePlacement.minMobileSize[0]}×
                    {activePlacement.minMobileSize[1]}
                  </p>
                  <p className="text-sky-900/80">
                    نسبت: دسکتاپ {activePlacement.desktopRatioLabel} — موبایل{' '}
                    {activePlacement.mobileRatioLabel} | فرمت: {activePlacement.formats} | سقف:{' '}
                    {activePlacement.maxUploadMB} مگابایت | نمایش:{' '}
                    {activePlacement.objectFit === 'contain'
                      ? 'بدون برش (contain)'
                      : 'پوشش کامل (cover)'}
                  </p>
                  <p className="text-sky-900/80">{activePlacement.hint}</p>
                </div>
              </Alert>

              {showsDesktopField ? (
                <div className="min-w-0 space-y-2">
                  <Field.UploadImage
                    name="mediaDesktopId"
                    label="تصویر بنر دسکتاپ *"
                    helperText={`ابعاد پیشنهادی: ${activePlacement.desktop}. ${activePlacement.hint}`}
                    scope="gallery"
                    expectedAspectRatio={activePlacement.desktopRatio}
                    aspectRatioTolerance={0.06}
                    previewAspectRatio={activePlacement.desktopRatio}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => copyPrompt('desktop')}
                  >
                    <Copy aria-hidden="true" />
                    کپی پرامپت ساخت تصویر دسکتاپ
                  </Button>
                </div>
              ) : null}

              {showsMobileField ? (
                <div className="min-w-0 space-y-2">
                  <Field.UploadImage
                    name="mediaMobileId"
                    label={mobileFieldRequired ? 'تصویر بنر موبایل *' : 'تصویر بنر موبایل'}
                    helperText={`ابعاد پیشنهادی: ${activePlacement.mobile}. ${activeDevice.hint}`}
                    scope="gallery"
                    expectedAspectRatio={activePlacement.mobileRatio}
                    aspectRatioTolerance={0.06}
                    previewAspectRatio={activePlacement.mobileRatio}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => copyPrompt('mobile')}
                  >
                    <Copy aria-hidden="true" />
                    کپی پرامپت ساخت تصویر موبایل
                  </Button>
                </div>
              ) : null}

              <Field.Text
                name="href"
                label="لینک مقصد *"
                fullWidth
                helperText="مثال: /store یا https://example.com"
              />

              <Field.Text
                name="position"
                label="ترتیب"
                type="number"
                fullWidth
                helperText="عدد کوچک‌تر جلوتر نمایش داده می‌شود"
              />

              <Field.Switch
                name="active"
                label="فعال"
                helperText="اسلاید غیرفعال در سایت نمایش داده نمی‌شود"
              />
            </div>
          </CardContent>
        </Card>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {isSubmitting ? (
            <LoaderCircle aria-label="در حال ذخیره" className="size-5 animate-spin text-primary" />
          ) : null}
          {editingId ? (
            <Button type="button" variant="ghost" onClick={cancelEdit} disabled={isSubmitting}>
              انصراف
            </Button>
          ) : null}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
            {editingId ? 'ذخیره تغییرات' : 'ذخیره اسلاید'}
          </Button>
        </div>
      </Form>

      <Card className="min-w-0 overflow-hidden">
        <CardHeader className="border-b">
          <CardTitle>لیست اسلایدها</CardTitle>
          <CardDescription>وضعیت و ترتیب بنرهای فعال فروشگاه را مدیریت کنید.</CardDescription>
        </CardHeader>
        <CardContent className="min-w-0 px-0 sm:px-2">
          {slides.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              هنوز اسلایدی ثبت نشده است.
            </p>
          ) : (
            <Table className="min-w-[1120px] [&_td]:whitespace-normal [&_td]:break-words [&_th]:whitespace-normal">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="text-center">ترتیب</TableHead>
                  <TableHead>جایگاه</TableHead>
                  <TableHead>نمایش در</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead>دسکتاپ</TableHead>
                  <TableHead>موبایل</TableHead>
                  <TableHead>لینک</TableHead>
                  <TableHead className="text-end">تاریخ ثبت</TableHead>
                  <TableHead className="sticky left-0 z-10 border-s bg-card text-end">
                    عملیات
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {slides.map((slide) => {
                  const device = slide.device ?? DEFAULT_SLIDE_DEVICE;
                  // A mobile-only slide has no desktop artwork; do not imply that one exists.
                  const desktopPreview =
                    device === 'mobile' ? undefined : slide.mediaDesktopId || slide.mediaId;
                  const mobilePreview =
                    device === 'desktop'
                      ? undefined
                      : slide.mediaMobileId || slide.mediaDesktopId || slide.mediaId;
                  const isActive = slide.active !== false;
                  const placementLabel =
                    SLIDE_PLACEMENTS[slide.placement ?? DEFAULT_SLIDE_PLACEMENT]?.label ??
                    SLIDE_PLACEMENTS[DEFAULT_SLIDE_PLACEMENT].label;

                  return (
                    <TableRow key={slide.id} className={cn(!isActive && 'opacity-55')}>
                      <TableCell className="text-center font-semibold tabular-nums">
                        {slide.position ?? 0}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{placementLabel}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={device === 'both' ? 'outline' : 'secondary'}
                          className={device === 'both' ? undefined : 'bg-primary/10 text-primary'}
                        >
                          {SLIDE_DEVICES[device]?.label ?? SLIDE_DEVICES.both.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button
                          type="button"
                          size="sm"
                          variant={isActive ? 'secondary' : 'outline'}
                          className={cn(
                            'h-7 px-2 text-xs',
                            isActive && 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200',
                          )}
                          aria-pressed={isActive}
                          onClick={() => toggleActive(slide)}
                          disabled={togglingId === slide.id}
                        >
                          {togglingId === slide.id ? (
                            <LoaderCircle aria-hidden="true" className="animate-spin" />
                          ) : null}
                          {isActive ? 'فعال' : 'غیرفعال'}
                        </Button>
                      </TableCell>
                      <TableCell>{renderPreview(desktopPreview)}</TableCell>
                      <TableCell>{renderPreview(mobilePreview)}</TableCell>
                      <TableCell className="max-w-[220px]">
                        <a
                          href={slide.href}
                          target="_blank"
                          rel="noreferrer"
                          className="block break-words text-primary underline-offset-4 hover:underline"
                        >
                          {slide.href}
                        </a>
                      </TableCell>
                      <TableCell className="text-end">{formatDate(slide.createdAt)}</TableCell>
                      <TableCell className="sticky left-0 z-10 border-s bg-card text-end">
                        <div className="flex justify-end gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`ویرایش اسلاید ${slide.href}`}
                            title="ویرایش اسلاید"
                            className={cn(editingId === slide.id && 'text-primary')}
                            onClick={() => startEdit(slide)}
                          >
                            <Pencil aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label={`حذف اسلاید ${slide.href}`}
                            title="حذف اسلاید"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => void handleDelete(slide.id)}
                            disabled={deletingId === slide.id}
                          >
                            {deletingId === slide.id ? (
                              <LoaderCircle aria-hidden="true" className="animate-spin" />
                            ) : (
                              <Trash2 aria-hidden="true" />
                            )}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
