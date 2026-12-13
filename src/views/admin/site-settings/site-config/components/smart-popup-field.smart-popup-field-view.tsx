'use client';

import { useId } from 'react';
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { ImagePlus, LoaderCircle, Plus, Sparkles, Trash2 } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { createEmptyStep, readAiJson, type SmartPopupFieldProps } from './smart-popup-field';

import type { useSmartPopupFieldController } from './smart-popup-field.smart-popup-field-controller';

type Model = ReturnType<typeof useSmartPopupFieldController>;

type PopupFieldProps = {
  control: Control<FieldValues>;
  name: string;
  label: string;
  disabled?: boolean;
  type?: 'text' | 'number';
  multiline?: boolean;
};

function PopupField({
  control,
  name,
  label,
  disabled,
  type = 'text',
  multiline = false,
}: PopupFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="min-w-0 space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Controller
        control={control}
        name={name as FieldPath<FieldValues>}
        disabled={disabled}
        render={({ field, fieldState }) => {
          const error = fieldState.error?.message;
          const commonProps = {
            id,
            name: field.name,
            disabled: disabled || field.disabled,
            onBlur: field.onBlur,
            ref: field.ref,
            value: field.value ?? '',
            'aria-invalid': Boolean(error),
            'aria-describedby': error ? errorId : undefined,
            className: error ? 'border-destructive focus-visible:ring-destructive/20' : undefined,
          };

          return (
            <div className="space-y-2">
              {multiline ? (
                <Textarea
                  {...commonProps}
                  rows={3}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              ) : (
                <Input
                  {...commonProps}
                  type={type}
                  min={type === 'number' ? 0 : undefined}
                  onChange={(event) => {
                    const raw = event.target.value;
                    field.onChange(
                      type === 'number' ? (raw === '' ? undefined : Number(raw)) : raw,
                    );
                  }}
                />
              )}
              {error ? (
                <p id={errorId} className="text-xs text-destructive" role="alert">
                  {error}
                </p>
              ) : null}
            </div>
          );
        }}
      />
    </div>
  );
}

function PopupSwitch({
  control,
  name,
  label,
  disabled,
}: {
  control: Control<FieldValues>;
  name: string;
  label: string;
  disabled?: boolean;
}) {
  const id = useId();

  return (
    <div className="flex min-h-12 items-center justify-between gap-4 rounded-lg border bg-background px-3 py-2">
      <Label htmlFor={id} className="cursor-pointer leading-6">
        {label}
      </Label>
      <Controller
        control={control}
        name={name as FieldPath<FieldValues>}
        disabled={disabled}
        render={({ field }) => (
          <Switch
            id={id}
            name={field.name}
            checked={Boolean(field.value)}
            onChange={(event) => field.onChange(event.currentTarget.checked)}
            onBlur={field.onBlur}
            ref={field.ref}
            disabled={disabled || field.disabled}
            className="has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
          />
        )}
      />
    </div>
  );
}

export function renderSmartPopupField(model: Model) {
  const {
    disabled,
    control,
    fields,
    append,
    remove,
    aiTextIndex,
    aiImageIndex,
    improveStepText,
    generateStepImage,
  } = model;

  return (
    <Card className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none">
      <CardHeader className="flex flex-col gap-1 border-b px-4 py-4 sm:px-5">
        <CardTitle className="text-base font-extrabold">پاپ‌آپ هوشمند سایت</CardTitle>
        <CardDescription className="text-sm leading-7">
          پیام چندمرحله‌ای قابل ویرایش برای صفحات سایت؛ با تغییر نسخه، دوباره برای کاربران نمایش
          داده می‌شود.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        <Alert
          className="border-accent/30 bg-accent/5 leading-7 text-accent-foreground"
          role="note"
        >
          مسیرها را با کاما جدا کنید. مثال: / ، /store ، /product/* . خالی بودن یعنی همه صفحات
          عمومی.
        </Alert>

        <div className="grid gap-3 md:grid-cols-2">
          <PopupSwitch
            control={control}
            name="smartPopup.enabled"
            label="فعال باشد"
            disabled={disabled}
          />
          <PopupSwitch
            control={control}
            name="smartPopup.showOnce"
            label="برای هر کاربر فقط یک‌بار"
            disabled={disabled}
          />
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          <PopupField
            control={control}
            name="smartPopup.version"
            label="نسخه نمایش"
            disabled={disabled}
          />
          <PopupField
            control={control}
            name="smartPopup.delayMs"
            label="تاخیر نمایش (میلی‌ثانیه)"
            type="number"
            disabled={disabled}
          />
          <PopupField
            control={control}
            name="smartPopup.pagesText"
            label="صفحات نمایش"
            disabled={disabled}
          />
        </div>

        <Separator />

        <div className="space-y-3">
          {fields.map((field, index) => (
            <section
              key={field.id}
              className="space-y-4 rounded-xl border bg-background p-3 sm:p-4"
            >
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold">مرحله {index + 1}</h3>
                <span className="flex-1" />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => remove(index)}
                  disabled={disabled || fields.length <= 1}
                >
                  <Trash2 aria-hidden className="size-4" />
                  حذف
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.title`}
                  label="عنوان"
                  disabled={disabled}
                />
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.actionLabel`}
                  label="متن دکمه"
                  disabled={disabled}
                />
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.actionHref`}
                  label="لینک دکمه"
                  disabled={disabled}
                />
              </div>

              <PopupField
                control={control}
                name={`smartPopup.steps.${index}.body`}
                label="متن"
                multiline
                disabled={disabled}
              />

              <div className="grid gap-3 md:grid-cols-2">
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.imageUrl`}
                  label="آدرس تصویر"
                  disabled={disabled}
                />
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.imageMediaId`}
                  label="Media ID"
                  disabled={disabled}
                />
              </div>

              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.aiTextPrompt`}
                  label="پرامپت متن AI"
                  disabled={disabled}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => void improveStepText(index)}
                  disabled={disabled || aiTextIndex !== null}
                >
                  {aiTextIndex === index ? (
                    <LoaderCircle aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <Sparkles aria-hidden className="size-4" />
                  )}
                  {aiTextIndex === index ? 'در حال تولید...' : 'بهبود متن'}
                </Button>
              </div>

              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <PopupField
                  control={control}
                  name={`smartPopup.steps.${index}.aiImagePrompt`}
                  label="پرامپت تصویر AI"
                  disabled={disabled}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => void generateStepImage(index)}
                  disabled={disabled || aiImageIndex !== null}
                >
                  {aiImageIndex === index ? (
                    <LoaderCircle aria-hidden className="size-4 animate-spin" />
                  ) : (
                    <ImagePlus aria-hidden className="size-4" />
                  )}
                  {aiImageIndex === index ? 'در حال تصویر...' : 'تولید تصویر'}
                </Button>
              </div>
            </section>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={() => append(createEmptyStep())}
          disabled={disabled}
        >
          <Plus aria-hidden className="size-4" />
          افزودن مرحله
        </Button>
      </CardContent>
    </Card>
  );
}
