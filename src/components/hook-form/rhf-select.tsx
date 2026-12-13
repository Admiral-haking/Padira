import * as React from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type RHFSelectProps = {
  name: string;
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  native?: boolean;
  children: React.ReactNode;
  className?: string;
};

type SelectOption = { value: string; label: React.ReactNode; disabled?: boolean };

function readOptions(children: React.ReactNode): SelectOption[] {
  return React.Children.toArray(children).flatMap((child) => {
    if (!React.isValidElement(child)) return [];
    const props = child.props as {
      value?: string | number;
      children?: React.ReactNode;
      disabled?: boolean;
    };
    if (child.type === React.Fragment) return readOptions(props.children);
    if (props.value === undefined || props.value === null) return [];

    return [{ value: String(props.value), label: props.children, disabled: props.disabled }];
  });
}

export function RHFSelect({
  name,
  label,
  helperText,
  placeholder,
  required,
  disabled,
  children,
  className,
}: RHFSelectProps) {
  const { control } = useFormContext();
  const id = `field-${name.replaceAll('.', '-')}`;
  const options = readOptions(children);

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const message = error?.message ?? helperText;
        return (
          <div className={cn('grid w-full gap-1.5', className)}>
            {label ? (
              <Label htmlFor={id}>
                {label}
                {required && !String(label).includes('*') ? ' *' : null}
              </Label>
            ) : null}
            <select
              {...field}
              id={id}
              value={field.value == null ? '' : String(field.value)}
              required={required}
              disabled={disabled}
              aria-invalid={!!error}
              aria-describedby={message ? `${id}-message` : undefined}
              className={cn(
                'flex h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground shadow-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50',
                error && 'border-destructive focus-visible:ring-destructive/20',
              )}
            >
              {placeholder ? <option value="">{placeholder}</option> : null}
              {options.map((option, index) => (
                <option key={`${option.value}-${index}`} value={option.value} disabled={option.disabled}>
                  {option.label}
                </option>
              ))}
            </select>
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

type RHFMultiSelectOption = { label: string; value: string };

type RHFMultiSelectProps = {
  name: string;
  label?: React.ReactNode;
  helperText?: React.ReactNode;
  placeholder?: string;
  options: RHFMultiSelectOption[];
  chip?: boolean;
  checkbox?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
};

export function RHFMultiSelect({
  name,
  label,
  helperText,
  placeholder = 'انتخاب کنید',
  options,
  chip = true,
  disabled,
  className,
}: RHFMultiSelectProps) {
  const { control } = useFormContext();
  const detailsRef = React.useRef<HTMLDetailsElement>(null);
  const id = `field-${name.replaceAll('.', '-')}`;

  React.useEffect(() => {
    const closeOnOutsideClick = (event: PointerEvent) => {
      const details = detailsRef.current;
      if (details && !details.contains(event.target as Node)) details.open = false;
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, []);

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const value: string[] = Array.isArray(field.value) ? field.value : [];
        const selected = options.filter((option) => value.includes(option.value));
        const message = error?.message ?? helperText;

        return (
          <div className={cn('grid w-full gap-1.5', className)}>
            {label ? <div id={`${id}-label`} className="text-sm font-medium">{label}</div> : null}
            <details
              ref={detailsRef}
              className="group relative"
              aria-disabled={disabled || undefined}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) field.onBlur();
              }}
            >
              <summary
                aria-labelledby={label ? `${id}-label` : undefined}
                aria-invalid={!!error}
                aria-describedby={message ? `${id}-message` : undefined}
                className={cn(
                  'flex min-h-11 w-full cursor-pointer list-none items-center justify-between gap-3 rounded-md border bg-background px-3 py-2 text-sm shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/30 [&::-webkit-details-marker]:hidden',
                  error && 'border-destructive',
                  disabled && 'pointer-events-none opacity-50',
                )}
                onClick={(event) => {
                  if (disabled) event.preventDefault();
                }}
              >
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  {selected.length === 0 ? (
                    <span className="text-muted-foreground">{placeholder}</span>
                  ) : chip ? (
                    selected.map((option) => (
                      <Badge key={option.value} variant="secondary">
                        {option.label}
                      </Badge>
                    ))
                  ) : (
                    <span className="truncate">{selected.map((option) => option.label).join('، ')}</span>
                  )}
                </span>
                <span aria-hidden className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180">
                  ⌄
                </span>
              </summary>
              <div
                role="group"
                aria-labelledby={label ? `${id}-label` : undefined}
                className="absolute inset-x-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-md border bg-card p-2 shadow-lg"
              >
                {options.length ? (
                  <div className="space-y-1">
                    {options.map((option) => {
                      const optionId = `${id}-${encodeURIComponent(option.value)}`;
                      return (
                        <div key={option.value} className="flex items-center gap-2 rounded px-2 py-2 hover:bg-accent">
                          <Checkbox
                            id={optionId}
                            checked={value.includes(option.value)}
                            disabled={disabled}
                            onChange={(event) => {
                              const next = event.target.checked
                                ? [...value, option.value]
                                : value.filter((item) => item !== option.value);
                              field.onChange(next);
                            }}
                          />
                          <Label htmlFor={optionId} className="flex-1 cursor-pointer font-normal">
                            {option.label}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="px-2 py-3 text-sm text-muted-foreground">گزینه‌ای برای انتخاب نیست.</p>
                )}
              </div>
            </details>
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
