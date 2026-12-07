'use client';

import { Box, InputBase, InputProps, Stack, SxProps } from '@mui/material';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import type { SearchSuggestion } from '@/services/search/search-suggestion-types';
import SuggestionsDropdown from './suggestions-dropdown';
import { useSearchSuggestions } from './use-search-suggestions';

type Props = InputProps & {
  boxSx?: SxProps;
  onSearchUrl?: string;
  alwaysShowSearch?: boolean;
  initialQuery?: string;
  preserveQueryParams?: boolean;
  onSearch?: (str: string) => any;
  /** Opt-in live autocomplete dropdown (storefront only). */
  suggest?: boolean;
};

export default function SearchBox({
  boxSx = {},
  onSearchUrl: url,
  alwaysShowSearch,
  initialQuery,
  preserveQueryParams,
  onSearch,
  suggest = false,
  sx: inputSx,
  ...props
}: Props) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery ?? '');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { suggestions, open, activeIndex, setOpen, setActiveIndex, moveActive } =
    useSearchSuggestions(query, suggest, containerRef);

  useEffect(() => {
    setQuery(initialQuery ?? '');
  }, [initialQuery]);

  const navigateToQuery = useCallback(
    (rawValue: string) => {
      const [onSearchUrl, search] = url?.split('?') || [];
      const normalizedQuery = rawValue.trim();

      setQuery(preserveQueryParams ? normalizedQuery : '');
      setOpen(false);

      if (onSearch) {
        void onSearch(normalizedQuery);
        return;
      }
      if (!onSearchUrl) {
        return;
      }

      let targetPath = onSearchUrl;
      let params = new URLSearchParams();
      if (preserveQueryParams) {
        params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
      }
      if (normalizedQuery) {
        params.set('q', normalizedQuery);
      } else {
        params.delete('q');
      }
      search?.split('&').forEach((x) => {
        const [k, v] = x.split('=');
        if (k) params.set(k, v);
      });
      const queryString = params.toString();
      if (queryString) {
        targetPath = `${onSearchUrl}?${queryString}`;
      }
      router.push(targetPath, { scroll: true });
    },
    [onSearch, preserveQueryParams, router, url],
  );

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (open && activeIndex >= 0 && suggestions[activeIndex]) {
      selectSuggestion(suggestions[activeIndex]);
      return;
    }
    navigateToQuery(query);
  }

  function selectSuggestion(suggestion: SearchSuggestion) {
    setOpen(false);
    setActiveIndex(-1);
    if (suggestion.kind === 'entity' && suggestion.url) {
      setQuery(preserveQueryParams ? suggestion.text : '');
      router.push(suggestion.url, { scroll: true });
      return;
    }
    navigateToQuery(suggestion.text);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!suggest || !open || suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  const inputBaseSx = {
    p: 1,
    '& input::placeholder': {
      color: 'var(--mui-palette-text-secondary)',
      opacity: 1,
    },
  };

  return (
    <Box
      ref={containerRef}
      sx={{
        position: 'relative',
        maxWidth: 400,
        width: '100%',
        ...boxSx,
      }}
    >
      <form onSubmit={onSubmit} noValidate autoComplete="off">
        <Stack
          direction="row"
          alignItems="center"
          gap={2}
          sx={{
            p: 0,
            overflow: 'hidden',
            transition: 'all .2s ease',
            px: 2,
            py: 1,
            // فیلد جست‌وجو یک «چاه» خاکستری است، نه یک کارت شناور: پرِ خنثی،
            // گوشهٔ ۸، بدون مرز و بدون سایه. کادر سفیدِ سایه‌دار قبلی روی هدرِ
            // سفید معلق به نظر می‌رسید و تنها عنصر برجستهٔ نوار بالا بود.
            borderRadius: 1,
            bgcolor: 'grey.200',
            border: 0,
            boxShadow: 'none',
            '&:hover': { bgcolor: 'grey.100' },
            '&:focus-within': {
              bgcolor: 'background.paper',
              boxShadow: 'inset 0 0 0 1px var(--mui-palette-secondary-main)',
            },
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={24}
            height={24}
            viewBox="0 0 24 24"
            style={{ flexShrink: 0, color: 'var(--mui-palette-text-secondary)' }}
          >
            <path
              fill="currentColor"
              d="M20.313 11.157a9.157 9.157 0 1 1-18.313 0a9.157 9.157 0 0 1 18.313 0"
              opacity={0.5}
            ></path>
            <path
              fill="currentColor"
              d="m17.1 18.122l3.666 3.666a.723.723 0 0 0 1.023-1.022L18.122 17.1a9 9 0 0 1-1.022 1.022"
            ></path>
          </svg>

          <InputBase
            {...props}
            placeholder="جست‌وجو..."
            sx={
              inputSx
                ? [inputBaseSx, ...(Array.isArray(inputSx) ? inputSx : [inputSx])]
                : inputBaseSx
            }
            fullWidth
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onFocus={() => suggest && suggestions.length > 0 && setOpen(true)}
            onKeyDown={onKeyDown}
          />
        </Stack>
      </form>

      {suggest && open && suggestions.length > 0 && (
        <SuggestionsDropdown
          suggestions={suggestions}
          activeIndex={activeIndex}
          onHover={setActiveIndex}
          onSelect={selectSuggestion}
        />
      )}
    </Box>
  );
}
