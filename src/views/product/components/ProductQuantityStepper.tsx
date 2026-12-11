'use client';

import { Minus, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type ProductQuantityStepperProps = {
  isPerUnit: boolean;
  value: number;
  minimum: number;
  max?: number;
  disabled: boolean;
  onChange: (value: number) => void;
};

/** Compact quantity control that preserves the cart's unit precision. */
export default function ProductQuantityStepper({
  isPerUnit,
  value,
  minimum,
  max,
  disabled,
  onChange,
}: ProductQuantityStepperProps) {
  const step = isPerUnit ? 0.001 : 1;

  return (
    <div className="flex min-h-11 items-center justify-between overflow-hidden rounded-lg border border-input bg-card">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="کاهش تعداد"
        onClick={() => onChange(value - step)}
        disabled={disabled || value <= minimum}
        className="h-11 w-11 rounded-none"
      >
        <Minus aria-hidden="true" className="size-4" />
      </Button>
      <Input
        value={value}
        type="number"
        disabled={disabled}
        aria-label={isPerUnit ? 'مقدار سفارش' : 'تعداد محصول'}
        min={minimum}
        max={max}
        step={step}
        inputMode={isPerUnit ? 'decimal' : 'numeric'}
        dir="ltr"
        onChange={(event) => {
          if (event.target.value === '') return;
          onChange(Number(event.target.value));
        }}
        className="h-11 w-14 rounded-none border-x border-y-0 border-input px-1 text-center text-sm font-bold shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="افزایش تعداد"
        onClick={() => onChange(value + step)}
        disabled={disabled || (max !== undefined && value >= max)}
        className="h-11 w-11 rounded-none"
      >
        <Plus aria-hidden="true" className="size-4" />
      </Button>
    </div>
  );
}
