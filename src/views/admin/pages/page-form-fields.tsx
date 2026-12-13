'use client';

import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import { FormControl, FormDescription, FormItem, FormLabel } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import type { PageFormValues, PageStatus } from './save';

type TextFieldName = 'title' | 'slug' | 'seoTitle' | 'seoDescription' | 'canonical' | 'jsonLd';

type PageTextFieldProps = {
  name: TextFieldName;
  label: string;
  description?: string;
  multiline?: boolean;
  rows?: number;
  dir?: 'ltr' | 'rtl';
  type?: 'text' | 'url';
};

export function PageTextField({
  name,
  label,
  description,
  multiline,
  rows = 4,
  dir,
  type = 'text',
}: PageTextFieldProps) {
  const { control } = useFormContext<PageFormValues>();
  const inputId = useId();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => (
        <FormItem>
          <FormLabel htmlFor={inputId}>{label}</FormLabel>
          <FormControl>
            {multiline ? (
              <Textarea
                {...field}
                id={inputId}
                rows={rows}
                dir={dir}
                aria-invalid={Boolean(error)}
                className={error ? 'border-destructive focus-visible:ring-destructive/25' : ''}
              />
            ) : (
              <Input
                {...field}
                id={inputId}
                type={type}
                dir={dir}
                aria-invalid={Boolean(error)}
                className={error ? 'border-destructive focus-visible:ring-destructive/25' : ''}
              />
            )}
          </FormControl>
          {error?.message ? (
            <p className="text-sm font-medium text-destructive">{error.message}</p>
          ) : description ? (
            <FormDescription>{description}</FormDescription>
          ) : null}
        </FormItem>
      )}
    />
  );
}

export function PageStatusField({
  options,
}: {
  options: Array<{ value: PageStatus; label: string }>;
}) {
  const { control } = useFormContext<PageFormValues>();
  const selectId = useId();

  return (
    <Controller
      name="status"
      control={control}
      render={({ field, fieldState: { error } }) => (
        <FormItem>
          <FormLabel htmlFor={selectId}>وضعیت</FormLabel>
          <FormControl>
            <select
              {...field}
              id={selectId}
              aria-invalid={Boolean(error)}
              className="flex h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            >
              {options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormControl>
          {error?.message ? (
            <p className="text-sm font-medium text-destructive">{error.message}</p>
          ) : null}
        </FormItem>
      )}
    />
  );
}

export function PageNoindexField() {
  const { control } = useFormContext<PageFormValues>();
  const labelId = useId();

  return (
    <Controller
      name="noindex"
      control={control}
      render={({ field, fieldState: { error } }) => (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
            <div className="space-y-1">
              <p id={labelId} className="text-sm font-medium">
                عدم ایندکس توسط موتورهای جست‌وجو (noindex)
              </p>
              <p className="text-xs text-muted-foreground">
                این صفحه در نتایج جست‌وجو نمایش داده نشود.
              </p>
            </div>
            <Switch
              ref={field.ref}
              name={field.name}
              checked={Boolean(field.value)}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(event.target.checked)}
              aria-labelledby={labelId}
              disabled={field.disabled}
            />
          </div>
          {error?.message ? (
            <p className="text-sm font-medium text-destructive">{error.message}</p>
          ) : null}
        </div>
      )}
    />
  );
}
