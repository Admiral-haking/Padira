'use client';

import { useMemo } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import SelectDropDown from '@/components/select';
import { Box } from '@mui/material';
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
    <Box
      sx={{
        '& .MuiButton-root': {
          minHeight: 44,
          px: 1.75,
          borderRadius: 1.25,
          bgcolor: 'background.paper',
          color: 'text.primary',
          border: '1px solid',
          borderColor: 'divider',
          fontWeight: 600,
          fontSize: 14,
          justifyContent: 'space-between',
          width: '100%',
          '&:hover': {
            bgcolor: 'background.paper',
            borderColor: 'grey.400',
          },
        },
      }}
    >
      <SelectDropDown
        label="ترتیب"
        value={currentSort}
        options={[
          { label: 'جدید ترین', value: 'newest' },
          { label: 'پرفروش ترین', value: 'popular' },
          { label: 'بیشترین تخفیف', value: 'discount' },
          { label: 'گران ترین', value: 'expensive' },
          { label: 'ارزان ترین', value: 'cheapest' },
        ]}
        onChange={handleChange}
      />
    </Box>
  );
}
