'use client';

import { Controller, useFormContext } from 'react-hook-form';

import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

type TextFieldProps = {
  name: string;
  label: string;
  helperText?: string;
  type?: string;
  multiline?: boolean;
  minRows?: number;
  maxLength?: number;
};

function FieldHint({ helperText, error }: { helperText?: string; error?: string }) {
  if (!helperText && !error) return null;
  return (
    <p className={`text-xs leading-5 ${error ? 'text-destructive' : 'text-muted-foreground'}`}>
      {error ?? helperText}
    </p>
  );
}

export function BlogTextField({
  name,
  label,
  helperText,
  type = 'text',
  multiline = false,
  minRows = 3,
  maxLength,
}: TextFieldProps) {
  const { control } = useFormContext();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <div className="space-y-2">
          <Label htmlFor={`blog-${name}`}>{label}</Label>
          {multiline ? (
            <Textarea
              {...field}
              id={`blog-${name}`}
              value={field.value ?? ''}
              rows={minRows}
              maxLength={maxLength}
              aria-invalid={Boolean(fieldState.error)}
            />
          ) : (
            <Input
              {...field}
              id={`blog-${name}`}
              type={type}
              value={field.value ?? ''}
              maxLength={maxLength}
              aria-invalid={Boolean(fieldState.error)}
              onChange={(event) => {
                const raw = event.target.value;
                field.onChange(type === 'number' ? (raw === '' ? undefined : Number(raw)) : raw);
              }}
            />
          )}
          <FieldHint helperText={helperText} error={fieldState.error?.message} />
        </div>
      )}
    />
  );
}

export function BlogSelectField({
  name,
  label,
  helperText,
  options,
  placeholder,
}: {
  name: string;
  label: string;
  helperText?: string;
  options: Array<{ value: string; label: string }>;
  placeholder: string;
}) {
  const { control } = useFormContext();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <div className="space-y-2">
          <Label htmlFor={`blog-${name}`}>{label}</Label>
          <Select value={String(field.value ?? '')} onValueChange={field.onChange}>
            <SelectTrigger id={`blog-${name}`} aria-invalid={Boolean(fieldState.error)}>
              <SelectValue>
                {options.find((option) => option.value === String(field.value ?? ''))?.label ??
                  placeholder}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldHint helperText={helperText} error={fieldState.error?.message} />
        </div>
      )}
    />
  );
}

export function BlogSwitchField({
  name,
  label,
  helperText,
}: {
  name: string;
  label: string;
  helperText?: string;
}) {
  const { control } = useFormContext();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <div className="flex items-start gap-3">
          <Switch
            checked={Boolean(field.value)}
            onChange={(event) => field.onChange(event.target.checked)}
            aria-label={label}
            role="switch"
          />
          <div className="space-y-1">
            <Label className="cursor-pointer">{label}</Label>
            <FieldHint helperText={helperText} error={fieldState.error?.message} />
          </div>
        </div>
      )}
    />
  );
}

export function BlogCategoryMultiField({
  name,
  label,
  options,
  helperText,
}: {
  name: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  helperText?: string;
}) {
  const { control } = useFormContext();

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => {
        const selected = Array.isArray(field.value) ? (field.value as string[]) : [];
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Label>{label}</Label>
              <Badge variant="secondary" className="font-normal">
                {selected.length.toLocaleString('fa-IR')} انتخاب
              </Badge>
            </div>
            <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border p-2">
              {options.map((option) => {
                const checked = selected.includes(option.value);
                return (
                  <label
                    key={option.value}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-muted/60"
                  >
                    <Checkbox
                      checked={checked}
                      onChange={(event) => {
                        field.onChange(
                          event.target.checked
                            ? [...selected, option.value]
                            : selected.filter((item) => item !== option.value),
                        );
                      }}
                    />
                    <span>{option.label}</span>
                  </label>
                );
              })}
            </div>
            <FieldHint helperText={helperText} error={fieldState.error?.message} />
          </div>
        );
      }}
    />
  );
}
