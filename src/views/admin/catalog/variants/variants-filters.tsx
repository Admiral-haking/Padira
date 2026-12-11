'use client';

import SearchBox from '@/components/search';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import type { useVariantsViewController } from './index.variants-view-controller';

type Model = ReturnType<typeof useVariantsViewController>;

const SORT_OPTIONS = [
  { value: 'updated-desc', label: 'آخرین تغییر' },
  { value: 'name-asc', label: 'نام، الفبایی' },
  { value: 'price-asc', label: 'قیمت، کم به زیاد' },
  { value: 'price-desc', label: 'قیمت، زیاد به کم' },
  { value: 'stock-asc', label: 'موجودی، کم به زیاد' },
  { value: 'stock-desc', label: 'موجودی، زیاد به کم' },
] as const;

/**
 * The filter surface. Two shapes, because this view has two callers: the full
 * admin page (facets + ranges), and the marketplace-linking picker that mounts
 * it with `onSelect` and only needs a search box.
 */
export function renderVariantsFilters(model: Model) {
  const {
    onSelect,
    q,
    setQ,
    searchText,
    setSearchText,
    facets,
    setFacets,
    ranges,
    setRanges,
    sort,
    setSort,
    displayData,
    handleLoadInventory,
  } = model;

  if (onSelect) {
    return (
      <div className="flex min-w-0 flex-col items-stretch justify-between gap-2 sm:flex-row sm:items-center">
        <SearchBox onSearch={setQ} initialQuery={q} />
        <RefreshButton onClick={() => handleLoadInventory()} />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <div className="w-full sm:w-[190px]">
          <Label id="variants-sort-label" className="mb-1 block text-xs text-muted-foreground">
            مرتب‌سازی
          </Label>
          <Select value={sort} onValueChange={setSort} className="w-full">
            <SelectTrigger aria-labelledby="variants-sort-label" className="h-10 text-right">
              <SelectValue>
                {SORT_OPTIONS.find((option) => option.value === sort)?.label ??
                  SORT_OPTIONS[0].label}
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="w-full">
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value} className="justify-end">
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <ListFilterBar
        search={searchText}
        onSearchChange={setSearchText}
        searchPlaceholder="جست‌وجو: نام واریانت، کد محصول، بارکد..."
        resultCount={displayData.length}
        right={<RefreshButton onClick={() => handleLoadInventory()} />}
        onClear={() => {
          setSearchText('');
          setQ('');
          setFacets({ active: [], stock: [], discount: [], stockMismatch: [], connection: [] });
          setRanges({ price: { min: '', max: '' }, discount: { min: '', max: '' } });
          setSort('updated-desc');
        }}
        onFacetChange={(key, values) => setFacets((p) => ({ ...p, [key]: values }))}
        onRangeChange={(key, next) => setRanges((p) => ({ ...p, [key]: next }))}
        facets={[
          {
            key: 'active',
            label: 'وضعیت',
            multi: false,
            value: facets.active,
            options: [
              { value: 'active', label: 'فعال' },
              { value: 'inactive', label: 'غیرفعال' },
            ],
          },
          {
            key: 'stock',
            label: 'موجودی',
            multi: false,
            value: facets.stock,
            options: [
              { value: 'instock', label: 'موجود' },
              { value: 'outofstock', label: 'ناموجود' },
            ],
          },
          {
            key: 'discount',
            label: 'تخفیف',
            multi: false,
            value: facets.discount,
            options: [
              { value: 'has', label: 'تخفیف‌دار' },
              { value: 'none', label: 'بدون تخفیف' },
            ],
          },
          {
            key: 'stockMismatch',
            label: 'اختلاف موجودی',
            multi: false,
            value: facets.stockMismatch,
            options: [
              { value: 'has', label: 'فقط ردیف قرمز' },
              { value: 'none', label: 'بدون اختلاف' },
            ],
          },
        ]}
        ranges={[
          {
            key: 'price',
            label: 'قیمت',
            min: ranges.price.min,
            max: ranges.price.max,
            unit: 'تومان',
          },
          {
            key: 'discount',
            label: 'مبلغ تخفیف',
            min: ranges.discount.min,
            max: ranges.discount.max,
            unit: 'تومان',
          },
        ]}
      />
    </div>
  );
}
