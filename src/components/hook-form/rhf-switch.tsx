import type { ChangeEvent, ReactNode } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

type RHFSwitchProps = {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  disabled?: boolean;
  className?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>, checked: boolean) => void;
};

export function RHFSwitch({
  name,
  label,
  helperText,
  disabled,
  className,
  onChange: externalChange,
}: RHFSwitchProps) {
  const { control } = useFormContext();
  const id = `field-${name.replaceAll('.', '-')}`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const message = error?.message ?? helperText;
        return (
          <div className={cn('grid gap-1.5', className)}>
            <div className="flex min-h-6 items-center gap-3">
              <Switch
                id={id}
                name={field.name}
                checked={!!field.value}
                disabled={disabled}
                onBlur={field.onBlur}
                aria-labelledby={label ? `${id}-label` : undefined}
                aria-label={label ? undefined : name}
                aria-invalid={!!error}
                aria-describedby={message ? `${id}-message` : undefined}
                onChange={(event) => {
                  const checked = event.target.checked;
                  field.onChange(checked);
                  externalChange?.(event, checked);
                }}
              />
              {label ? <span id={`${id}-label`} className="text-sm font-medium">{label}</span> : null}
            </div>
            {message ? (
              <p
                id={`${id}-message`}
                className={cn('text-xs text-muted-foreground', error && 'text-destructive')}
              >
                {message}
              </p>
            ) : null}
          </div>
        );
      }}
    />
  );
}

type MultiSwitchOption = { label: string; value: string };

type RHFMultiSwitchProps = {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  options: MultiSwitchOption[];
  disabled?: boolean;
  className?: string;
};

export function RHFMultiSwitch({
  name,
  label,
  helperText,
  options,
  disabled,
  className,
}: RHFMultiSwitchProps) {
  const { control } = useFormContext();
  const id = `field-${name.replaceAll('.', '-')}`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const value: string[] = Array.isArray(field.value) ? field.value : [];
        const message = error?.message ?? helperText;
        return (
          <fieldset className={cn('grid gap-2', className)}>
            {label ? <legend className="text-sm font-medium">{label}</legend> : null}
            <div className="grid gap-3">
              {options.map((option, index) => {
                const checked = value.includes(option.value);
                return (
                  <div key={option.value} className="flex items-center gap-3">
                    <Switch
                      id={`${id}-${index}`}
                      checked={checked}
                      disabled={disabled}
                      onBlur={field.onBlur}
                      aria-label={option.label}
                      onChange={(event) => {
                        field.onChange(
                          event.target.checked
                            ? [...value, option.value]
                            : value.filter((item) => item !== option.value),
                        );
                      }}
                    />
                    <Label htmlFor={`${id}-${index}`}>{option.label}</Label>
                  </div>
                );
              })}
            </div>
            {message ? (
              <p
                id={`${id}-message`}
                className={cn('text-xs text-muted-foreground', error && 'text-destructive')}
              >
                {message}
              </p>
            ) : null}
          </fieldset>
        );
      }}
    />
  );
}
