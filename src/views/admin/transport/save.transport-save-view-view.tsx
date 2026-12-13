'use client';

import { LoaderCircle, Plus, Trash2 } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Controller, type Control, type FieldPath } from 'react-hook-form';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { PROVINCE_NAMES } from '@/utils/location';
import { createEmptyPricingRow, type TransportFormValues } from './save';

import type { useTransportSaveViewController } from './save.transport-save-view-controller';

type Model = ReturnType<typeof useTransportSaveViewController>;
type Choice = { value: string; label: string };

function TextField({
  control,
  name,
  label,
  placeholder,
  inputMode,
  dir,
}: {
  control: Control<TransportFormValues>;
  name: string;
  label: string;
  placeholder?: string;
  inputMode?: ComponentProps<'input'>['inputMode'];
  dir?: ComponentProps<'input'>['dir'];
}) {
  const id = name.replaceAll('.', '-');
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Controller
        control={control}
        name={name as FieldPath<TransportFormValues>}
        render={({ field, fieldState }) => (
          <>
            <Input
              {...field}
              id={id}
              value={String(field.value ?? '')}
              placeholder={placeholder}
              inputMode={inputMode}
              dir={dir}
              aria-invalid={Boolean(fieldState.error)}
            />
            {fieldState.error?.message ? (
              <p role="alert" className="text-sm text-destructive">
                {fieldState.error.message}
              </p>
            ) : null}
          </>
        )}
      />
    </div>
  );
}

function SelectField({
  control,
  name,
  label,
  placeholder,
  options,
  allowEmpty = false,
  disabled = false,
}: {
  control: Control<TransportFormValues>;
  name: string;
  label: string;
  placeholder: string;
  options: Choice[];
  allowEmpty?: boolean;
  disabled?: boolean;
}) {
  const id = name.replaceAll('.', '-');
  const emptyValue = '__padira_empty__';

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Controller
        control={control}
        name={name as FieldPath<TransportFormValues>}
        render={({ field, fieldState }) => {
          const currentValue = String(field.value ?? '');
          const selected = options.find((option) => option.value === currentValue);
          return (
            <>
              <Select
                value={currentValue || (allowEmpty ? emptyValue : undefined)}
                onValueChange={(value) => field.onChange(value === emptyValue ? '' : value)}
              >
                <SelectTrigger
                  id={id}
                  disabled={disabled}
                  aria-invalid={Boolean(fieldState.error)}
                  aria-label={label}
                >
                  <SelectValue>{selected?.label ?? placeholder}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {allowEmpty ? <SelectItem value={emptyValue}>{placeholder}</SelectItem> : null}
                  {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldState.error?.message ? (
                <p role="alert" className="text-sm text-destructive">
                  {fieldState.error.message}
                </p>
              ) : null}
            </>
          );
        }}
      />
    </div>
  );
}

export function renderTransportSaveView(model: Model) {
  const {
    formError,
    isEditing,
    methods,
    control,
    isSubmitting,
    fields,
    append,
    remove,
    cityOptionsByIndex,
    onSubmit,
  } = model;

  return (
    <main dir="rtl" className="container mx-auto max-w-5xl space-y-6 px-4 py-6 md:py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">
          {isEditing ? 'ویرایش روش حمل و نقل' : 'روش حمل و نقل جدید'}
        </h1>
        <p className="text-sm text-muted-foreground">
          محدودهٔ مقصد، قیمت پایه و هزینهٔ اضافه‌وزن را مشخص کنید.
        </p>
      </header>

      {formError ? (
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          {formError}
        </Alert>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>اطلاعات اصلی</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-5 md:grid-cols-2">
            <TextField control={control} name="name" label="نام روش *" />
            <div className="space-y-2">
              <Label htmlFor="transport-is-active">وضعیت</Label>
              <div className="flex min-h-11 items-center gap-3">
                <Switch
                  id="transport-is-active"
                  checked={Boolean(methods.watch('isActive'))}
                  onChange={(event) => methods.setValue('isActive', event.currentTarget.checked)}
                  aria-label="فعال بودن روش حمل و نقل"
                />
                <span className="text-sm text-muted-foreground">
                  {methods.watch('isActive') ? 'فعال' : 'غیرفعال'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>ردیف‌های قیمت‌گذاری</CardTitle>
              <p className="text-sm text-muted-foreground">
                برای هر استان یا شهر می‌توانید تعرفهٔ جداگانه ثبت کنید.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => append(createEmptyPricingRow())}
            >
              <Plus aria-hidden="true" />
              افزودن ردیف
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {fields.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">
                هنوز ردیفی ثبت نشده است.
              </p>
            ) : null}

            {fields.map((field, index) => {
              const prefix = `pricingRows.${index}`;
              return (
                <Card key={field.id} className="gap-4 py-4 shadow-none">
                  <CardHeader className="flex flex-row items-center justify-between px-4">
                    <CardTitle className="text-base">ردیف {index + 1}</CardTitle>
                    {fields.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`حذف ردیف ${index + 1}`}
                        onClick={() => remove(index)}
                      >
                        <Trash2 aria-hidden="true" className="text-destructive" />
                      </Button>
                    ) : null}
                  </CardHeader>
                  <CardContent className="grid gap-4 px-4 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <SelectField
                        control={control}
                        name={`${prefix}.state`}
                        label="استان"
                        placeholder="انتخاب استان"
                        options={PROVINCE_NAMES.map((value) => ({ value, label: value }))}
                        allowEmpty
                      />
                    </div>
                    <div className="md:col-span-4">
                      <SelectField
                        control={control}
                        name={`${prefix}.city`}
                        label="شهر"
                        placeholder="انتخاب شهر"
                        options={(cityOptionsByIndex[index] ?? []).map((value) => ({
                          value,
                          label: value,
                        }))}
                        allowEmpty
                        disabled={!methods.watch(`pricingRows.${index}.state`)}
                      />
                    </div>
                    <div className="md:col-span-4">
                      <TextField
                        control={control}
                        name={`${prefix}.label`}
                        label="عنوان نمایش"
                        placeholder="مثال: سفارشی ۲ روزه"
                      />
                    </div>
                    <div className="md:col-span-6">
                      <TextField
                        control={control}
                        name={`${prefix}.basePrice`}
                        label="قیمت پایه (تومان)"
                        inputMode="numeric"
                        dir="ltr"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <TextField
                        control={control}
                        name={`${prefix}.baseWeightLimit`}
                        label="حد وزن پایه"
                        inputMode="numeric"
                        dir="ltr"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <SelectField
                        control={control}
                        name={`${prefix}.baseWeightUnit`}
                        label="واحد وزن"
                        placeholder="واحد وزن"
                        options={[
                          { value: 'kg', label: 'کیلوگرم' },
                          { value: 'g', label: 'گرم' },
                        ]}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <TextField
                        control={control}
                        name={`${prefix}.overageStepWeight`}
                        label="گام اضافه‌وزن"
                        inputMode="numeric"
                        dir="ltr"
                      />
                    </div>
                    <div className="md:col-span-3">
                      <SelectField
                        control={control}
                        name={`${prefix}.overageStepUnit`}
                        label="واحد گام"
                        placeholder="واحد وزن"
                        options={[
                          { value: 'kg', label: 'کیلوگرم' },
                          { value: 'g', label: 'گرم' },
                        ]}
                      />
                    </div>
                    <div className="md:col-span-6">
                      <TextField
                        control={control}
                        name={`${prefix}.overageStepPrice`}
                        label="قیمت هر گام اضافه (تومان)"
                        inputMode="numeric"
                        dir="ltr"
                      />
                    </div>
                    <div className="md:col-span-6">
                      <TextField
                        control={control}
                        name={`${prefix}.maxWeight`}
                        label="حداکثر وزن (اختیاری)"
                        placeholder="اگر خالی باشد محدودیتی اعمال نمی‌شود"
                        inputMode="numeric"
                        dir="ltr"
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={isSubmitting} className="min-w-32">
            {isSubmitting ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
            {isSubmitting ? 'در حال ذخیره…' : 'ذخیره'}
          </Button>
        </div>
      </form>
    </main>
  );
}
