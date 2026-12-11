'use client';

import { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ON_SALE_PARAM, PRICE_MAX_PARAM, PRICE_MIN_PARAM } from './search-params';

type StorePriceFilterProps = {
  min?: number;
  max?: number;
  onSale: boolean;
  onApply: (updates: Record<string, string | undefined>) => void;
};

const toInput = (value?: number) => (value === undefined ? '' : String(value));

/** Price range and sale-only filters; changing the range applies on confirmation. */
export default function StorePriceFilter({ min, max, onSale, onApply }: StorePriceFilterProps) {
  const [minInput, setMinInput] = useState(toInput(min));
  const [maxInput, setMaxInput] = useState(toInput(max));
  const saleId = useId();

  useEffect(() => setMinInput(toInput(min)), [min]);
  useEffect(() => setMaxInput(toInput(max)), [max]);

  const digitsOnly = (value: string) => value.replace(/[^\d]/g, '');
  const dirty = minInput !== toInput(min) || maxInput !== toInput(max);
  const invalid = minInput !== '' && maxInput !== '' && Number(minInput) > Number(maxInput);

  const apply = () => {
    if (invalid) return;
    onApply({
      [PRICE_MIN_PARAM]: minInput === '' ? undefined : minInput,
      [PRICE_MAX_PARAM]: maxInput === '' ? undefined : maxInput,
    });
  };

  return (
    <section className="space-y-3 border-b py-4">
      <h3 className="text-[13px] font-extrabold">محدودهٔ قیمت</h3>
      <div className="flex items-center gap-2">
        <Input
          type="text"
          inputMode="numeric"
          placeholder="از"
          aria-label="حداقل قیمت به تومان"
          value={minInput}
          onChange={(event) => setMinInput(digitsOnly(event.target.value))}
          onKeyDown={(event) => event.key === 'Enter' && apply()}
          dir="ltr"
          className="h-10 min-w-0 text-center tabular-nums"
        />
        <span className="shrink-0 text-xs text-muted-foreground">تا</span>
        <Input
          type="text"
          inputMode="numeric"
          placeholder="تا"
          aria-label="حداکثر قیمت به تومان"
          value={maxInput}
          onChange={(event) => setMaxInput(digitsOnly(event.target.value))}
          onKeyDown={(event) => event.key === 'Enter' && apply()}
          dir="ltr"
          className="h-10 min-w-0 text-center tabular-nums"
        />
      </div>

      <p
        className={invalid ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}
        role={invalid ? 'alert' : undefined}
      >
        {invalid ? 'حداقل قیمت از حداکثر بیشتر است.' : 'مبلغ به تومان'}
      </p>

      {dirty ? (
        <Button
          type="button"
          className="min-h-10 w-full"
          size="sm"
          disabled={invalid}
          onClick={apply}
        >
          اعمال قیمت
        </Button>
      ) : null}

      <div className="flex min-h-11 items-center justify-between gap-3 border-t pt-3">
        <Label htmlFor={saleId} className="cursor-pointer text-[13px] font-bold">
          فقط کالاهای تخفیف‌دار
        </Label>
        <Switch
          id={saleId}
          checked={onSale}
          onChange={(event) =>
            onApply({ [ON_SALE_PARAM]: event.currentTarget.checked ? '1' : undefined })
          }
          aria-label="فقط کالاهای تخفیف‌دار"
        />
      </div>
    </section>
  );
}
