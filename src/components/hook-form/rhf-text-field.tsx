import type { ChangeEvent, ChangeEventHandler, InputHTMLAttributes, ReactNode } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type Props = {
  name: string;
  label?: ReactNode;
  helperText?: ReactNode;
  type?: React.HTMLInputTypeAttribute;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  fullWidth?: boolean;
  multiline?: boolean;
  minRows?: number;
  maxRows?: number;
  inputProps?: InputHTMLAttributes<HTMLInputElement>;
  slotProps?: { htmlInput?: InputHTMLAttributes<HTMLInputElement> };
  parse?: (value: string) => unknown;
  onChange?: ChangeEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  className?: string;
};

export function RHFTextField({
  name,
  label,
  helperText,
  type = 'text',
  placeholder,
  disabled,
  required,
  multiline,
  minRows,
  maxRows,
  inputProps,
  slotProps,
  parse,
  onChange: externalChange,
  className,
}: Props) {
  const { control } = useFormContext();
  const id = `field-${name.replaceAll('.', '-')}`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const { ref, value, onChange, ...restField } = field;
        const displayValue = type === 'number' ? (value ?? '') : (value ?? '');
        const htmlInputProps = { ...inputProps, ...slotProps?.htmlInput };
        const message = error?.message ?? helperText;
        const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
          const raw = event.target.value;
          let next: unknown = raw;

          if (type === 'number') next = raw === '' ? undefined : Number(raw);
          if (parse) next = parse(raw);

          onChange(next);
          externalChange?.(event);
        };

        return (
          <div className={cn('grid w-full gap-1.5', className)}>
            {label ? (
              <Label htmlFor={id}>
                {label}
                {required && !String(label).includes('*') ? ' *' : null}
              </Label>
            ) : null}
            {multiline ? (
              <Textarea
                {...(htmlInputProps as InputHTMLAttributes<HTMLTextAreaElement>)}
                {...restField}
                ref={ref}
                id={id}
                value={displayValue}
                placeholder={placeholder ?? htmlInputProps.placeholder}
                disabled={disabled}
                required={required}
                rows={minRows}
                aria-invalid={!!error}
                aria-describedby={message ? `${id}-message` : undefined}
                className={cn(error && 'border-destructive focus-visible:ring-destructive/20')}
                onChange={handleChange}
                style={maxRows ? { maxHeight: `${maxRows * 1.5}rem`, overflowY: 'auto' } : undefined}
              />
            ) : (
              <Input
                {...htmlInputProps}
                {...restField}
                ref={ref}
                id={id}
                type={type}
                value={displayValue}
                placeholder={placeholder ?? htmlInputProps.placeholder}
                disabled={disabled}
                required={required}
                aria-invalid={!!error}
                aria-describedby={message ? `${id}-message` : undefined}
                className={cn(error && 'border-destructive focus-visible:ring-destructive/20')}
                onChange={handleChange}
              />
            )}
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
