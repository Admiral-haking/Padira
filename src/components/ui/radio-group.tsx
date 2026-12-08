'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

type RadioContextValue = { value?: string; setValue: (value: string) => void; name?: string };
const RadioContext = React.createContext<RadioContextValue | null>(null);

function RadioGroup({
  value,
  defaultValue,
  onValueChange,
  name,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
}) {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue);
  const current = value ?? uncontrolledValue;
  const setValue = (next: string) => {
    if (value === undefined) setUncontrolledValue(next);
    onValueChange?.(next);
  };
  return (
    <RadioContext.Provider value={{ value: current, setValue, name }}>
      <div
        role="radiogroup"
        data-slot="radio-group"
        className={cn('grid gap-2', className)}
        {...props}
      />
    </RadioContext.Provider>
  );
}

const RadioGroupItem = React.forwardRef<
  HTMLInputElement,
  React.ComponentProps<'input'> & { value: string }
>(({ className, value, onChange, ...props }, ref) => {
  const context = React.useContext(RadioContext);
  if (!context) throw new Error('RadioGroupItem must be used inside RadioGroup');
  return (
    <input
      ref={ref}
      type="radio"
      value={value}
      name={context.name}
      checked={context.value === value}
      onChange={(event) => {
        onChange?.(event);
        if (!event.defaultPrevented) context.setValue(value);
      }}
      data-slot="radio-group-item"
      className={cn(
        'size-4 accent-[var(--accent)] focus-visible:outline-2 focus-visible:outline-ring',
        className,
      )}
      {...props}
    />
  );
});
RadioGroupItem.displayName = 'RadioGroupItem';

export { RadioGroup, RadioGroupItem };
