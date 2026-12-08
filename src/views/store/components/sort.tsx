'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { StoreViewSearchParams } from '..';

type SortOption = 'newest' | 'expensive' | 'cheapest' | 'popular' | 'discount';

function extractSort(searchParams: StoreViewSearchParams): SortOption {
  const raw = Array.isArray(searchParams.sort) ? searchParams.sort[0] : searchParams.sort;
  if (raw === 'expensive' || raw === 'cheapest' || raw === 'popular' || raw === 'discount') {
    return raw;
  }
  return 'newest';
}

export default function StoreSort({ searchParams }: { searchParams: StoreViewSearchParams }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();

  const initialSort = useMemo(() => extractSort(searchParams), [searchParams]);

  const currentSort = useMemo(() => {
    const fromSearch = params?.get('sort');
    if (
      fromSearch === 'expensive' ||
      fromSearch === 'cheapest' ||
      fromSearch === 'popular' ||
      fromSearch === 'discount'
    ) {
      return fromSearch;
    }
    if (fromSearch === 'newest') {
      return 'newest';
    }
    return initialSort;
  }, [params, initialSort]);

  const handleChange = (value: string) => {
    const nextSort: SortOption =
      value === 'expensive' || value === 'cheapest' || value === 'popular' || value === 'discount'
        ? value
        : 'newest';
    const current = new URLSearchParams(params?.toString());
    current.delete('sort');
    current.delete('page');
    if (nextSort !== 'newest') {
      current.set('sort', nextSort);
    }
    const queryString = current.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname || '/');
  };

  return (
    <Select value={currentSort} onValueChange={handleChange}>
      <SelectTrigger
        aria-label="مرتب‌سازی محصولات"
        className="h-11 w-full min-w-0 rounded-lg border-input bg-card px-4 font-semibold text-foreground shadow-none hover:bg-muted"
      >
        <SelectValue placeholder="ترتیب">
          {
            {
              newest: 'جدیدترین',
              popular: 'پرفروش‌ترین',
              discount: 'بیشترین تخفیف',
              expensive: 'گران‌ترین',
              cheapest: 'ارزان‌ترین',
            }[currentSort]
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="newest">جدیدترین</SelectItem>
        <SelectItem value="popular">پرفروش‌ترین</SelectItem>
        <SelectItem value="discount">بیشترین تخفیف</SelectItem>
        <SelectItem value="expensive">گران‌ترین</SelectItem>
        <SelectItem value="cheapest">ارزان‌ترین</SelectItem>
      </SelectContent>
    </Select>
  );
}
