'use client';

import { useId, type ReactNode } from 'react';
import {
  CalendarClock,
  BrainCircuit,
  Megaphone,
  Search,
  Settings2,
  ShoppingBag,
  Store,
  type LucideIcon,
} from 'lucide-react';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  useFormContext,
} from 'react-hook-form';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { isPadiraSystemDisabled } from '@/config/padira';
import { CONFIG_SECTIONS, type ConfigFieldDefinition } from '../config-field-presets';
import type { EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';

interface EssentialConfigFieldsetProps {
  disabled?: boolean;
  envLookup?: Record<string, EnvVariableSummary | undefined>;
}

const sectionIconMap: Record<string, LucideIcon> = {
  storefront: Store,
  notifications: Megaphone,
  ops: Settings2,
  ai: BrainCircuit,
  seo: Search,
  schedules: CalendarClock,
};

const sectionAccentMap: Record<string, string> = {
  storefront: 'bg-primary/10 text-primary',
  notifications: 'bg-success/10 text-success',
  ops: 'bg-warning/10 text-warning-foreground',
  ai: 'bg-accent/10 text-accent-foreground',
  seo: 'bg-primary/10 text-primary',
  schedules: 'bg-secondary text-secondary-foreground',
};

function buildHelperText(field: ConfigFieldDefinition, env?: EnvVariableSummary): ReactNode {
  if (!field.envKey || !env) return field.helperText;

  return (
    <div className="space-y-1.5">
      {field.helperText ? <p>{field.helperText}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant="outline"
          className={
            env.present
              ? 'border-success/40 text-success'
              : 'border-warning/40 text-warning-foreground'
          }
        >
          ENV: {env.key}
        </Badge>
        <span className="text-xs text-muted-foreground">
          {env.present ? 'تنظیم شده در .env' : 'هنوز در .env خالی است'}
        </span>
      </div>
    </div>
  );
}

function FieldRenderer({
  field,
  control,
  disabled,
  env,
}: {
  field: ConfigFieldDefinition;
  control: Control<FieldValues>;
  disabled?: boolean;
  env?: EnvVariableSummary;
}) {
  const id = useId();
  const name = `configFields.${field.key}` as FieldPath<FieldValues>;
  const helperText = buildHelperText(field, env);

  if (field.type === 'switch') {
    return (
      <Controller
        control={control}
        name={name}
        disabled={disabled}
        render={({ field: controlField, fieldState }) => (
          <div className="flex min-h-16 items-start justify-between gap-4 rounded-lg border bg-muted/20 p-3">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor={id} className="cursor-pointer leading-6">
                {field.label}
              </Label>
              {helperText ? (
                <div className="text-xs leading-6 text-muted-foreground">{helperText}</div>
              ) : null}
              {fieldState.error?.message ? (
                <p className="text-xs text-destructive" role="alert">
                  {fieldState.error.message}
                </p>
              ) : null}
            </div>
            <Switch
              id={id}
              name={controlField.name}
              checked={Boolean(controlField.value)}
              onChange={(event) => controlField.onChange(event.currentTarget.checked)}
              onBlur={controlField.onBlur}
              ref={controlField.ref}
              disabled={disabled || controlField.disabled}
              className="mt-1 shrink-0 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50"
            />
          </div>
        )}
      />
    );
  }

  return (
    <Controller
      control={control}
      name={name}
      disabled={disabled}
      render={({ field: controlField, fieldState }) => {
        const error = fieldState.error?.message;
        const inputClass = error ? 'border-destructive focus-visible:ring-destructive/20' : '';
        const commonProps = {
          id,
          name: controlField.name,
          value: controlField.value ?? '',
          onBlur: controlField.onBlur,
          ref: controlField.ref,
          disabled: disabled || controlField.disabled,
          required: field.required,
          'aria-invalid': Boolean(error),
          'aria-describedby': error ? `${id}-error` : undefined,
          className: inputClass,
        };

        return (
          <div className="min-w-0 space-y-2">
            <Label htmlFor={id}>{field.label}</Label>
            {field.type === 'select' ? (
              <select
                {...commonProps}
                onChange={(event) => controlField.onChange(event.target.value)}
                className={`flex h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 ${inputClass}`}
              >
                <option value="">انتخاب کنید</option>
                {(field.options ?? []).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ) : field.type === 'textarea' ? (
              <Textarea
                {...commonProps}
                rows={field.rows ?? 3}
                placeholder={field.placeholder}
                onChange={(event) => controlField.onChange(event.target.value)}
              />
            ) : (
              <Input
                {...commonProps}
                type={field.type === 'tel' ? 'tel' : field.type === 'url' ? 'url' : 'text'}
                placeholder={field.placeholder}
                dir={field.type === 'tel' || field.type === 'url' ? 'ltr' : undefined}
                onChange={(event) => controlField.onChange(event.target.value)}
              />
            )}
            {helperText ? (
              <div className="text-xs leading-6 text-muted-foreground">{helperText}</div>
            ) : null}
            {error ? (
              <p id={`${id}-error`} className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        );
      }}
    />
  );
}

export default function EssentialConfigFieldset({
  disabled,
  envLookup,
}: EssentialConfigFieldsetProps) {
  const { control } = useFormContext();
  const lookup = envLookup ?? {};

  return (
    <div className="space-y-4">
      {CONFIG_SECTIONS.map((section) => {
        const visibleFields = section.fields.filter(
          (field) => !field.disabledSystem || !isPadiraSystemDisabled(field.disabledSystem),
        );
        if (!visibleFields.length) return null;

        const Icon = sectionIconMap[section.id] ?? ShoppingBag;
        const accent = sectionAccentMap[section.id] ?? 'bg-primary/10 text-primary';

        return (
          <Card
            key={section.id}
            className="gap-0 overflow-hidden rounded-xl border-border p-0 shadow-none"
          >
            <CardHeader className="flex flex-row items-start gap-3 border-b px-4 py-4 sm:px-5">
              <span className={`grid size-10 shrink-0 place-items-center rounded-lg ${accent}`}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 space-y-1">
                <CardTitle className="text-base font-bold">{section.title}</CardTitle>
                <CardDescription className="text-sm leading-7">{section.subtitle}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="grid gap-3 p-4 md:grid-cols-2 md:gap-4 sm:p-5">
              {visibleFields.map((field) => (
                <div
                  key={field.key}
                  className={field.type === 'textarea' ? 'md:col-span-2' : undefined}
                >
                  <FieldRenderer
                    field={field}
                    control={control}
                    disabled={disabled}
                    env={field.envKey ? lookup[field.envKey] : undefined}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
