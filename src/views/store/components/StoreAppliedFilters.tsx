'use client';

import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import { ON_SALE_PARAM, PRICE_MAX_PARAM, PRICE_MIN_PARAM } from './search-params';
import { normalizeAttributes, useStoreFilters } from './use-store-filters';

const faPrice = (value: number) => value.toLocaleString('fa-IR');

type StoreAppliedFiltersProps = {
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

function AppliedFilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex min-h-8 max-w-full items-center gap-1 rounded-full border bg-card px-2.5 text-xs font-semibold text-foreground">
      <span className="truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`حذف فیلتر ${label}`}
        className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      >
        <X aria-hidden="true" className="size-3.5" />
      </button>
    </span>
  );
}

/** Removable chips make active product filters visible above the grid. */
export default function StoreAppliedFilters({
  attributes,
  searchParams,
}: StoreAppliedFiltersProps) {
  const {
    applied,
    totalAppliedCount,
    priceRange,
    onSale,
    toggleAndApply,
    setScalarParams,
    clearAll,
  } = useStoreFilters({ attributes, searchParams });

  if (totalAppliedCount === 0) return null;

  const selected = normalizeAttributes(applied, attributes);
  const labelFor = (attributeKey: string, value: string) => {
    const attribute = attributes.find((item) => item.key === attributeKey);
    const option = attribute?.options.find((item) => item.value === value);
    return `${attribute?.label ?? attributeKey}: ${option?.label ?? value}`;
  };

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="فیلترهای فعال">
      {Object.entries(selected).flatMap(([key, values]) =>
        values.map((value) => (
          <AppliedFilterChip
            key={`${key}-${value}`}
            label={labelFor(key, value)}
            onRemove={() => toggleAndApply(key, value)}
          />
        )),
      )}
      {priceRange.min !== undefined ? (
        <AppliedFilterChip
          label={`از ${faPrice(priceRange.min)} تومان`}
          onRemove={() => setScalarParams({ [PRICE_MIN_PARAM]: undefined })}
        />
      ) : null}
      {priceRange.max !== undefined ? (
        <AppliedFilterChip
          label={`تا ${faPrice(priceRange.max)} تومان`}
          onRemove={() => setScalarParams({ [PRICE_MAX_PARAM]: undefined })}
        />
      ) : null}
      {onSale ? (
        <AppliedFilterChip
          label="فقط تخفیف‌دار"
          onRemove={() => setScalarParams({ [ON_SALE_PARAM]: undefined })}
        />
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={clearAll}
        className="min-h-8 px-2 text-xs font-bold text-primary"
      >
        حذف همه
      </Button>
    </div>
  );
}
