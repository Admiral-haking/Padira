'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import SelectDropDown from '@/components/select';
import type { SearchSortOption } from '../loaders';

export function parseSearchSort(value: string | null | undefined): SearchSortOption {
  if (value === 'cheapest' || value === 'expensive' || value === 'discount' || value === 'newest') {
    return value;
  }
  return 'relevance';
}

// Sort control for the product tab of the search page. Non-product scopes keep
// relevance ordering, so the caller only renders this when scope === 'product'.
export default function SearchSort() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();

  const currentSort = parseSearchSort(params?.get('sort'));

  const handleChange = (value: string) => {
    const nextSort = parseSearchSort(value);
    const current = new URLSearchParams(params?.toString());
    current.delete('sort');
    if (nextSort !== 'relevance') {
      current.set('sort', nextSort);
    }
    const queryString = current.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname || '/search');
  };

  return (
    <SelectDropDown
      label="ترتیب"
      value={currentSort}
      options={[
        { label: 'مرتبط‌ترین', value: 'relevance' },
        { label: 'ارزان‌ترین', value: 'cheapest' },
        { label: 'گران‌ترین', value: 'expensive' },
        { label: 'بیشترین تخفیف', value: 'discount' },
        { label: 'جدیدترین', value: 'newest' },
      ]}
      onChange={handleChange}
    />
  );
}
