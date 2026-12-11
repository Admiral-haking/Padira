'use client';

import { Button } from '@/components/ui/button';
import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import { STORE_STICKY_TOP } from '../store-tokens';
import StoreFilterGroup from './StoreFilterGroup';
import StorePriceFilter from './StorePriceFilter';
import { normalizeAttributes, useStoreFilters } from './use-store-filters';

type StoreFilterSidebarProps = {
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
};

/** Persistent desktop filter rail; each selection applies immediately. */
export default function StoreFilterSidebar({ attributes, searchParams }: StoreFilterSidebarProps) {
  const {
    applied,
    totalAppliedCount,
    priceRange,
    onSale,
    toggleAndApply,
    setScalarParams,
    clearAll,
  } = useStoreFilters({ attributes, searchParams });
  const selected = normalizeAttributes(applied, attributes);

  return (
    <aside
      aria-label="فیلترهای فروشگاه"
      className="sticky hidden max-h-[calc(100vh-180px)] overflow-y-auto rounded-xl border bg-card p-4 md:block"
      style={{ top: STORE_STICKY_TOP.md }}
    >
      <header className="mb-1 flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold">فیلترها</h2>
        {totalAppliedCount > 0 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearAll}
            className="min-h-9 px-2 text-xs font-bold text-primary"
          >
            حذف همه
          </Button>
        ) : null}
      </header>

      <StorePriceFilter
        min={priceRange.min}
        max={priceRange.max}
        onSale={onSale}
        onApply={setScalarParams}
      />

      {attributes.map((attribute) => (
        <StoreFilterGroup
          key={attribute.key}
          attribute={attribute}
          selected={selected}
          onToggle={toggleAndApply}
        />
      ))}
    </aside>
  );
}
