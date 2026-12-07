import { useEffect, useState } from 'react';

import { buildVariantFilterParams } from './variant-filter-params';

type FilterRanges = Record<string, { min: string; max: string }>;

type UseVariantFiltersOptions = {
  initialSearch?: string;
  query: string;
  onQueryChange: (value: string) => void;
  onPageReset: () => void;
};

export function useVariantFilters({
  initialSearch,
  query,
  onQueryChange,
  onPageReset,
}: UseVariantFiltersOptions) {
  const [searchText, setSearchText] = useState(initialSearch || '');
  const [facets, setFacets] = useState<Record<string, string[]>>({
    active: [],
    stock: [],
    discount: [],
    stockMismatch: [],
    connection: [],
  });
  const [ranges, setRanges] = useState<FilterRanges>({
    price: { min: '', max: '' },
    discount: { min: '', max: '' },
  });
  const [sort, setSort] = useState('updated-desc');
  const [committedFilters, setCommittedFilters] = useState('');

  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchText.trim() !== query.trim()) onQueryChange(searchText);
    }, 450);
    return () => clearTimeout(handle);
  }, [onQueryChange, query, searchText]);

  useEffect(() => {
    const handle = setTimeout(() => {
      const next = buildVariantFilterParams(facets, ranges, sort);
      setCommittedFilters((previous) => {
        if (previous !== next) onPageReset();
        return next;
      });
    }, 450);
    return () => clearTimeout(handle);
  }, [facets, onPageReset, ranges, sort]);

  return {
    searchText,
    setSearchText,
    facets,
    setFacets,
    ranges,
    setRanges,
    sort,
    setSort,
    committedFilters,
  };
}
