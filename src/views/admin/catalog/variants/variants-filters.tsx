'use client';

import { MenuItem, Stack, TextField } from '@mui/material';

import SearchBox from '@/components/search';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { RefreshButton } from '@/components/refresh';

import type { useVariantsViewController } from './index.variants-view-controller';

type Model = ReturnType<typeof useVariantsViewController>;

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
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        sx={{ gap: 1, minWidth: 0 }}
      >
        <SearchBox onSearch={setQ} alwaysShowSearch initialQuery={q} />
        <RefreshButton onClick={() => handleLoadInventory()} />
      </Stack>
    );
  }

  return (
    <Stack gap={1}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="flex-end">
        <TextField
          select
          size="small"
          label="مرتب‌سازی"
          value={sort}
          onChange={(event) => setSort(event.target.value)}
          sx={{ minWidth: { xs: '100%', sm: 190 } }}
        >
          <MenuItem value="updated-desc">آخرین تغییر</MenuItem>
          <MenuItem value="name-asc">نام، الفبایی</MenuItem>
          <MenuItem value="price-asc">قیمت، کم به زیاد</MenuItem>
          <MenuItem value="price-desc">قیمت، زیاد به کم</MenuItem>
          <MenuItem value="stock-asc">موجودی، کم به زیاد</MenuItem>
          <MenuItem value="stock-desc">موجودی، زیاد به کم</MenuItem>
        </TextField>
      </Stack>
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
          {
            key: 'connection',
            label: 'اتصال به مارکت‌پلیس',
            value: facets.connection,
            options: [
              { value: 'dgk', label: 'دیجی‌کالا' },
              { value: 'snp', label: 'اسنپ‌شاپ' },
              { value: 'bsl', label: 'باسلام' },
              { value: 'none', label: 'بدون اتصال' },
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
    </Stack>
  );
}
