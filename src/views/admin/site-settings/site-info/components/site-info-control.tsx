'use client';

import { useId } from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

type SiteInfoOption = { value: string; label: string };

type SiteInfoTextFieldProps = {
  name: string;
  label: string;
  disabled?: boolean;
  placeholder?: string;
  helperText?: string;
  multiline?: boolean;
  minRows?: number;
  dir?: 'ltr' | 'rtl' | 'auto';
  options?: SiteInfoOption[];
};

const controlClass = 'min-h-11 rounded-lg';

export function SiteInfoTextField({
  name,
  label,
  disabled,
  placeholder,
  helperText,
  multiline,
  minRows = 3,
  dir,
  options,
}: SiteInfoTextFieldProps) {
  const { control } = useFormContext();
  const id = `site-info-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const value = field.value == null ? '' : String(field.value);
        const describedBy = [helperText ? descriptionId : null, error?.message ? errorId : null]
          .filter(Boolean)
          .join(' ');

        return (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id}>{label}</Label>
            {options ? (
              <select
                id={id}
                name={field.name}
                ref={field.ref}
                value={value}
                onBlur={field.onBlur}
                onChange={field.onChange}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy || undefined}
                className={`${controlClass} w-full border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <option value="">انتخاب کنید</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : multiline ? (
              <Textarea
                id={id}
                {...field}
                value={value}
                rows={minRows}
                placeholder={placeholder}
                disabled={disabled}
                dir={dir}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy || undefined}
                className="min-h-24 rounded-lg"
              />
            ) : (
              <Input
                id={id}
                {...field}
                value={value}
                placeholder={placeholder}
                disabled={disabled}
                dir={dir}
                aria-invalid={Boolean(error)}
                aria-describedby={describedBy || undefined}
                className={controlClass}
              />
            )}
            {helperText ? (
              <p id={descriptionId} className="text-xs leading-relaxed text-muted-foreground">
                {helperText}
              </p>
            ) : null}
            {error?.message ? (
              <p id={errorId} role="alert" className="text-xs font-medium text-destructive">
                {error.message}
              </p>
            ) : null}
          </div>
        );
      }}
    />
  );
}

export function SiteInfoSwitch({
  name,
  label,
  disabled,
}: {
  name: string;
  label: string;
  disabled?: boolean;
}) {
  const { control } = useFormContext();
  const id = `site-info-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <div className="flex min-h-12 items-center justify-between gap-4 rounded-lg border bg-card px-4 py-3">
          <Label htmlFor={id} className="cursor-pointer text-sm font-semibold">
            {label}
          </Label>
          <Switch
            id={id}
            name={field.name}
            checked={Boolean(field.value)}
            onBlur={field.onBlur}
            onChange={(event) => field.onChange(event.currentTarget.checked)}
            disabled={disabled}
            aria-label={label}
          />
        </div>
      )}
    />
  );
}
