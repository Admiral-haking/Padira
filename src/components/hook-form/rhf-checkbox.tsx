import type { ReactNode } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type RHFCheckboxProps = {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  disabled?: boolean;
  className?: string;
};

export function RHFCheckbox({ name, label, helperText, disabled, className }: RHFCheckboxProps) {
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
            <div className="flex items-center gap-2">
              <Checkbox
                id={id}
                name={field.name}
                checked={!!field.value}
                disabled={disabled}
                onBlur={field.onBlur}
                aria-invalid={!!error}
                aria-describedby={message ? `${id}-message` : undefined}
                onChange={(event) => field.onChange(event.target.checked)}
              />
              {label ? <Label htmlFor={id}>{label}</Label> : null}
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

type MultiCheckboxOption = { label: string; value: string };

type RHFMultiCheckboxProps = {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  options: MultiCheckboxOption[];
  disabled?: boolean;
  className?: string;
};

export function RHFMultiCheckbox({
  name,
  label,
  helperText,
  options,
  disabled,
  className,
}: RHFMultiCheckboxProps) {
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
            <div className="grid gap-2">
              {options.map((option, index) => {
                const optionId = `${id}-${index}`;
                return (
                  <div key={option.value} className="flex items-center gap-2">
                    <Checkbox
                      id={optionId}
                      checked={value.includes(option.value)}
                      disabled={disabled}
                      onBlur={field.onBlur}
                      onChange={(event) => {
                        field.onChange(
                          event.target.checked
                            ? [...value, option.value]
                            : value.filter((item) => item !== option.value),
                        );
                      }}
                    />
                    <Label htmlFor={optionId}>{option.label}</Label>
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
