import type { ChangeEvent, ReactNode } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

type Option = { label: string; value: string };

type RHFRadioGroupProps = {
  name: string;
  options: Option[];
  label?: ReactNode;
  helperText?: ReactNode;
  disabled?: boolean;
  className?: string;
  onChange?: (event: ChangeEvent<HTMLInputElement>, value: string) => void;
};

export function RHFRadioGroup({
  name,
  options,
  label,
  helperText,
  disabled,
  className,
  onChange: externalChange,
}: RHFRadioGroupProps) {
  const { control } = useFormContext();
  const id = `field-${name.replaceAll('.', '-')}`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const message = error?.message ?? helperText;
        return (
          <div className={cn('grid gap-2', className)}>
            {label ? <div id={`${id}-label`} className="text-sm font-medium">{label}</div> : null}
            <RadioGroup
              name={field.name}
              value={field.value == null ? '' : String(field.value)}
              aria-labelledby={label ? `${id}-label` : undefined}
              aria-invalid={!!error}
              aria-describedby={message ? `${id}-message` : undefined}
              className="gap-2"
              onValueChange={(next) => field.onChange(next)}
              onBlur={field.onBlur}
            >
              {options.map((option, index) => {
                const optionId = `${id}-${index}`;
                return (
                  <div key={option.value} className="flex items-center gap-2">
                    <RadioGroupItem
                      id={optionId}
                      value={option.value}
                      disabled={disabled}
                      onChange={(event) => externalChange?.(event, option.value)}
                    />
                    <Label htmlFor={optionId}>{option.label}</Label>
                  </div>
                );
              })}
            </RadioGroup>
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
