'use client';

import { Search } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentProps, FocusEvent, FormEvent, KeyboardEvent } from 'react';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { SearchSuggestion } from '@/services/search/search-suggestion-types';
import SuggestionsDropdown from './suggestions-dropdown';
import { useSearchSuggestions } from './use-search-suggestions';

type Props = Omit<
  ComponentProps<typeof Input>,
  'value' | 'onChange' | 'onFocus' | 'onKeyDown' | 'className'
> & {
  /** Previous admin call sites used this as the initial input value. */
  value?: string;
  className?: string;
  containerClassName?: string;
  onSearchUrl?: string;
  initialQuery?: string;
  preserveQueryParams?: boolean;
  onSearch?: (str: string) => unknown;
  /** Opt-in live autocomplete dropdown (storefront only). */
  suggest?: boolean;
  onChange?: (event: ChangeEvent<HTMLInputElement>) => void;
  onFocus?: (event: FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
};

export default function SearchBox({
  value,
  className,
  containerClassName,
  onSearchUrl: url,
  initialQuery,
  preserveQueryParams,
  onSearch,
  suggest = false,
  onChange,
  onFocus,
  onKeyDown: onInputKeyDown,
  placeholder = 'جست‌وجو...',
  ...inputProps
}: Props) {
  const router = useRouter();
  const initialValue = initialQuery ?? value ?? '';
  const [query, setQuery] = useState(initialValue);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listId = useId();
  const { suggestions, open, activeIndex, setOpen, setActiveIndex, moveActive } =
    useSearchSuggestions(query, suggest, containerRef);

  useEffect(() => {
    setQuery(initialQuery ?? value ?? '');
  }, [initialQuery, value]);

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

      let params = new URLSearchParams();
      if (preserveQueryParams) {
        params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
      }
      if (normalizedQuery) {
        params.set('q', normalizedQuery);
      } else {
        params.delete('q');
      }
      search?.split('&').forEach((item) => {
        const [key, entryValue] = item.split('=');
        if (key) params.set(key, entryValue);
      });
      const queryString = params.toString();
      const targetPath = queryString ? `${onSearchUrl}?${queryString}` : onSearchUrl;
      router.push(targetPath, { scroll: true });
    },
    [onSearch, preserveQueryParams, router, setOpen, url],
  );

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

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (open && activeIndex >= 0 && suggestions[activeIndex]) {
      selectSuggestion(suggestions[activeIndex]);
      return;
    }
    navigateToQuery(query);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (suggest && open && suggestions.length > 0) {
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
    onInputKeyDown?.(event);
  }

  return (
    <div ref={containerRef} className={cn('relative w-full max-w-[400px]', containerClassName)}>
      <form onSubmit={onSubmit} noValidate autoComplete="off" className="w-full">
        <div className="relative w-full">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            {...inputProps}
            className={cn(
              'h-11 rounded-lg border-0 bg-muted px-4 pe-10 text-right shadow-none transition-colors placeholder:text-muted-foreground hover:bg-muted/70 focus-visible:border-ring focus-visible:bg-background focus-visible:ring-1 focus-visible:ring-ring/40',
              className,
            )}
            placeholder={placeholder}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              onChange?.(event);
            }}
            onFocus={(event) => {
              if (suggest && suggestions.length > 0) setOpen(true);
              onFocus?.(event);
            }}
            onKeyDown={handleKeyDown}
            role={suggest ? 'combobox' : undefined}
            aria-haspopup={suggest ? 'listbox' : undefined}
            aria-autocomplete={suggest ? 'list' : undefined}
            aria-expanded={suggest ? open : undefined}
            aria-controls={suggest && open && suggestions.length > 0 ? listId : undefined}
            aria-activedescendant={
              suggest && open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined
            }
          />
        </div>
      </form>

      {suggest && open && suggestions.length > 0 && (
        <SuggestionsDropdown
          id={listId}
          suggestions={suggestions}
          activeIndex={activeIndex}
          onHover={setActiveIndex}
          onSelect={selectSuggestion}
        />
      )}
    </div>
  );
}
