import * as React from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

type RHFAutocompleteProps = {
  name: string;
  options: string[];
  helperText?: React.ReactNode;
  label?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  multiple?: boolean;
  className?: string;
};

export function RHFAutocomplete({
  name,
  options,
  helperText,
  label,
  placeholder,
  disabled,
  multiple = false,
  className,
}: RHFAutocompleteProps) {
  const { control } = useFormContext();
  const [query, setQuery] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const id = `field-${name.replaceAll('.', '-')}`;

  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState: { error } }) => {
        const selected: string[] = multiple
          ? Array.isArray(field.value)
            ? field.value
            : []
          : typeof field.value === 'string' && field.value
            ? [field.value]
            : [];
        const filtered = options.filter((option) =>
          option.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
        );
        const message = error?.message ?? helperText;
        const inputValue = open ? query : multiple ? '' : String(field.value ?? '');
        const commit = (option: string) => {
          if (multiple) {
            field.onChange(
              selected.includes(option)
                ? selected.filter((item) => item !== option)
                : [...selected, option],
            );
            setQuery('');
          } else {
            field.onChange(option);
            setQuery('');
            setOpen(false);
          }
        };

        return (
          <div
            className={cn('relative grid w-full gap-1.5', className)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
              field.onBlur();
            }}
          >
            {label ? <Label htmlFor={id}>{label}</Label> : null}
            {multiple && selected.length ? (
              <div className="flex flex-wrap gap-1.5">
                {selected.map((item) => (
                  <Badge key={item} variant="secondary" className="gap-1">
                    {item}
                    <button
                      type="button"
                      aria-label={`حذف ${item}`}
                      disabled={disabled}
                      className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => field.onChange(selected.filter((value: string) => value !== item))}
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            ) : null}
            <Input
              ref={field.ref}
              id={id}
              type="text"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={`${id}-options`}
              aria-invalid={!!error}
              aria-describedby={message ? `${id}-message` : undefined}
              autoComplete="off"
              value={inputValue}
              placeholder={placeholder ?? 'جست‌وجو و انتخاب کنید'}
              disabled={disabled}
              className={cn(error && 'border-destructive focus-visible:ring-destructive/20')}
              onFocus={() => {
                setQuery('');
                setOpen(true);
              }}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setOpen(false);
                  setQuery('');
                } else if (event.key === 'Enter' && open && filtered[0]) {
                  event.preventDefault();
                  commit(filtered[0]);
                } else if (event.key === 'Backspace' && multiple && !query && selected.length) {
                  field.onChange(selected.slice(0, -1));
                }
              }}
            />
            {open ? (
              <div
                id={`${id}-options`}
                role="listbox"
                aria-multiselectable={multiple || undefined}
                className="absolute inset-x-0 top-full z-50 mt-1 max-h-60 overflow-y-auto rounded-md border bg-card p-1 shadow-lg"
              >
                {filtered.length ? (
                  filtered.map((option) => {
                    const isSelected = selected.includes(option);
                    return (
                      <button
                        key={option}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        className={cn(
                          'flex w-full items-center justify-between rounded-sm px-3 py-2 text-start text-sm hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:outline-none',
                          isSelected && 'bg-accent/60',
                        )}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => commit(option)}
                      >
                        {option}
                        {isSelected ? <span aria-hidden>✓</span> : null}
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-4 text-center text-sm text-muted-foreground">
                    گزینه‌ای پیدا نشد.
                  </p>
                )}
              </div>
            ) : null}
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
