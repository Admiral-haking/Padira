'use client';

import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import {
  loadSearchResults,
  type SearchEntityType,
  type SearchScope,
  type SiteSearchItem,
} from './loaders';
import SearchSort, { parseSearchSort } from './components/sort';
import { SearchResultCard, TYPE_LABELS } from './components/search-result-card';
import {
  FallbackSuggestion,
  SearchInputBar,
  SearchSuggestions,
} from './components/search-query-controls';
import { axiosRequest } from '@/utils/axios-request';
import { normalizeSearchText } from '@/utils/text';

const PAGE_SIZE = 20;
const RECENT_SEARCHES_KEY = 'app:recent-searches:v1';

const SCOPE_LABELS: Record<SearchScope, string> = {
  all: 'همه',
  product: 'کالاها',
  category: 'دسته‌بندی‌ها',
  blogPost: 'بلاگ',
  page: 'صفحه‌ها',
};

function parseScope(value: string | null): SearchScope {
  if (value === 'product' || value === 'category' || value === 'blogPost' || value === 'page') {
    return value;
  }
  return 'all';
}

function SearchHeading() {
  return <h1 className="sr-only">جست‌وجو در فروشگاه</h1>;
}

function SearchToolbar({
  q,
  scope,
  tabs,
  onScopeChange,
}: {
  q: string;
  scope: SearchScope;
  tabs: Array<{ value: SearchScope; label: string; count: number }>;
  onScopeChange: (scope: SearchScope) => void;
}) {
  return (
    <div className="mb-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <Tabs
        value={scope}
        onValueChange={(value) => onScopeChange(value as SearchScope)}
        className="min-w-0"
      >
        <TabsList
          aria-label="نوع نتایج جست‌وجو"
          className="h-auto w-full justify-start overflow-x-auto sm:w-fit"
        >
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="h-9 shrink-0 px-3">
              {tab.label}
              {q ? ` (${new Intl.NumberFormat('fa-IR').format(tab.count)})` : ''}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {scope === 'product' && q ? <SearchSort /> : null}
    </div>
  );
}

function ResultsSummary({ loading, q, total }: { loading: boolean; q: string; total: number }) {
  if (!q || loading) return null;

  return (
    <p className="mb-2 text-xs text-muted-foreground">
      {total > 0
        ? `${new Intl.NumberFormat('fa-IR').format(total)} نتیجه برای «${q}»`
        : `نتیجه‌ای برای «${q}» یافت نشد`}
    </p>
  );
}

function SearchResultsGrid({
  items,
  loading,
  q,
  scope,
}: {
  items: SiteSearchItem[];
  loading: boolean;
  q: string;
  scope: SearchScope;
}) {
  const showEmpty = !loading && items.length === 0 && !!q;
  const showInitial = !loading && items.length === 0 && !q;

  return (
    <div
      className={cn(
        'my-4 grid gap-3 md:gap-4',
        scope === 'product'
          ? 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4'
          : 'grid-cols-1 md:grid-cols-2',
      )}
    >
      {loading && items.length === 0 ? <LoadingResults /> : null}
      {!loading || items.length > 0
        ? items.map((item) => <ResultGridItem key={item.id} item={item} />)
        : null}
      {showEmpty ? <EmptySearch q={q} /> : null}
      {showInitial ? <InitialSearchState /> : null}
    </div>
  );
}

function ResultGridItem({ item }: { item: SiteSearchItem }) {
  // Every result the same width, on the same baseline. The grid used to give the
  // first product a `span 2` cell and nudge every fifth result down 12px, which
  // made a page of results read as broken rather than as a comparison grid —
  // the same uniformity rule the store and homepage grids follow.
  return (
    <div className="h-full min-w-0">
      <SearchResultCard item={item} />
    </div>
  );
}

function LoadingResults() {
  return (
    <div
      className="col-span-full flex justify-center py-16"
      role="status"
      aria-label="در حال جست‌وجو"
    >
      <LoaderCircle aria-hidden="true" className="size-8 animate-spin text-primary" />
    </div>
  );
}

function EmptySearch({ q }: { q: string }) {
  return (
    <div className="col-span-full flex flex-col items-center gap-3 py-16 text-center">
      <p className="text-muted-foreground">نتیجه‌ای برای «{q}» یافت نشد</p>
      <p className="text-sm text-muted-foreground">
        می‌توانید عبارت دیگری را امتحان کنید یا همه کالاها را ببینید.
      </p>
      <Button asChild variant="outline">
        <Link href="/store">مشاهده همه کالاها</Link>
      </Button>
    </div>
  );
}

function InitialSearchState() {
  return (
    <div className="col-span-full py-16 text-center">
      <p className="text-muted-foreground">
        نام کالا، دسته‌بندی، مقاله یا صفحه مورد نظر را جست‌وجو کنید
      </p>
    </div>
  );
}

function visiblePageItems(
  page: number,
  pages: number,
): Array<number | 'ellipsis-start' | 'ellipsis-end'> {
  if (pages <= 7) return Array.from({ length: pages }, (_, index) => index + 1);
  const numbers = [...new Set([1, page - 1, page, page + 1, pages])]
    .filter((item) => item >= 1 && item <= pages)
    .sort((left, right) => left - right);
  const items: Array<number | 'ellipsis-start' | 'ellipsis-end'> = [];
  numbers.forEach((number, index) => {
    if (index > 0 && number - numbers[index - 1] > 1) {
      items.push(index === 1 ? 'ellipsis-start' : 'ellipsis-end');
    }
    items.push(number);
  });
  return items;
}

function SearchPagination({
  loading,
  page,
  pages,
  onPageChange,
}: {
  loading: boolean;
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
}) {
  if (pages <= 1 || loading) return null;

  return (
    <div className="mt-4 border-t pt-4">
      <Pagination aria-label="صفحه‌های نتایج جست‌وجو" dir="ltr">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#search-results-start"
              aria-disabled={page <= 1}
              className={page <= 1 ? 'pointer-events-none opacity-50' : undefined}
              onClick={(event) => {
                event.preventDefault();
                if (page > 1) onPageChange(page - 1);
              }}
            />
          </PaginationItem>
          {visiblePageItems(page, pages).map((item) =>
            typeof item === 'number' ? (
              <PaginationItem key={item}>
                <PaginationLink
                  href="#search-results-start"
                  isActive={item === page}
                  aria-label={`صفحه ${item.toLocaleString('fa-IR')}`}
                  onClick={(event) => {
                    event.preventDefault();
                    onPageChange(item);
                  }}
                >
                  {item.toLocaleString('fa-IR')}
                </PaginationLink>
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <PaginationEllipsis />
              </PaginationItem>
            ),
          )}
          <PaginationItem>
            <PaginationNext
              href="#search-results-start"
              aria-disabled={page >= pages}
              className={page >= pages ? 'pointer-events-none opacity-50' : undefined}
              onClick={(event) => {
                event.preventDefault();
                if (page < pages) onPageChange(page + 1);
              }}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}

export default function SearchView() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const q = searchParams?.get('q') || '';
  const scope = parseScope(searchParams?.get('scope') ?? null);
  const sort = parseSearchSort(searchParams?.get('sort'));
  const [inputValue, setInputValue] = useState(q);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<SiteSearchItem[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [quickSuggestions, setQuickSuggestions] = useState<SiteSearchItem[]>([]);
  const [fallbackSuggestion, setFallbackSuggestion] = useState<string | null>(null);
  const [facets, setFacets] = useState<Record<SearchEntityType, number>>({
    product: 0,
    category: 0,
    blogPost: 0,
    page: 0,
  });

  useEffect(() => {
    setInputValue(q);
  }, [q]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY) ?? '[]');
      if (Array.isArray(stored)) {
        setRecentSearches(
          stored.filter(
            (item): item is string => typeof item === 'string' && item.trim().length > 0,
          ),
        );
      }
    } catch {
      setRecentSearches([]);
    }
  }, []);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  function pushSearch(nextQuery: string, nextScope: SearchScope = scope) {
    const normalized = normalizeSearchText(nextQuery);
    if (typeof window !== 'undefined' && normalized) {
      const nextRecent = [
        normalized,
        ...recentSearches.filter((item) => item !== normalized),
      ].slice(0, 6);
      window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(nextRecent));
      setRecentSearches(nextRecent);
    }
    const params = new URLSearchParams();
    if (normalized) params.set('q', normalized);
    if (nextScope !== 'all') params.set('scope', nextScope);
    // Price/discount sorts only make sense inside the product tab.
    if (nextScope === 'product' && sort !== 'relevance') params.set('sort', sort);
    router.push(params.toString() ? `/search?${params}` : '/search');
  }

  function handleInput(value: string) {
    setInputValue(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => pushSearch(value), 400);
  }

  function handleScopeChange(nextScope: SearchScope) {
    setPage(1);
    pushSearch(inputValue, nextScope);
  }

  useEffect(() => {
    const normalized = normalizeSearchText(inputValue);
    if (!normalized || normalized.length < 2 || normalized === q) {
      setQuickSuggestions([]);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      axiosRequest(`/api/search?q=${encodeURIComponent(normalized)}&scope=all&limit=5&skip=0`, {
        method: 'GET',
      })
        .then((response) =>
          response.ok ? response.json() : Promise.reject(new Error('search_failed')),
        )
        .then((result: { items?: SiteSearchItem[] }) => {
          if (!active) return;
          setQuickSuggestions(Array.isArray(result.items) ? result.items : []);
        })
        .catch(() => {
          if (active) setQuickSuggestions([]);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [inputValue, q]);

  const prevKeyRef = useRef(`${q}:${scope}:${sort}`);
  useEffect(() => {
    const key = `${q}:${scope}:${sort}`;
    let fetchPage = page;

    if (prevKeyRef.current !== key) {
      fetchPage = 1;
      prevKeyRef.current = key;
    }

    if (fetchPage !== page) {
      setPage(fetchPage);
      return;
    }

    if (!q) {
      setItems([]);
      setTotal(0);
      setPages(1);
      setFallbackSuggestion(null);
      setFacets({ product: 0, category: 0, blogPost: 0, page: 0 });
      return;
    }

    setLoading(true);
    loadSearchResults({ q, page: fetchPage, scope, sort })
      .then((result) => {
        setItems(result.items);
        setTotal(result.total);
        setFacets(result.facets);
        setPages(Math.max(1, Math.ceil(result.total / PAGE_SIZE)));
        setFallbackSuggestion(
          result.fallback?.used ? (result.fallback.suggestedQuery ?? null) : null,
        );
      })
      .catch(() => toast.error('متأسفانه جست‌وجو با خطا مواجه شد'))
      .finally(() => setLoading(false));
  }, [q, scope, sort, page]);

  const tabs = useMemo(
    () => [
      {
        value: 'all' as SearchScope,
        label: SCOPE_LABELS.all,
        count: Object.values(facets).reduce((a, b) => a + b, 0),
      },
      { value: 'product' as SearchScope, label: SCOPE_LABELS.product, count: facets.product },
      { value: 'category' as SearchScope, label: SCOPE_LABELS.category, count: facets.category },
      { value: 'blogPost' as SearchScope, label: SCOPE_LABELS.blogPost, count: facets.blogPost },
      { value: 'page' as SearchScope, label: SCOPE_LABELS.page, count: facets.page },
    ],
    [facets],
  );

  const visibleTabs = q
    ? tabs.filter((tab) => tab.value === 'all' || tab.value === scope || tab.count > 0)
    : tabs.slice(0, 1);

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    window.requestAnimationFrame(() => {
      document
        .getElementById('search-results-start')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <SearchHeading />
      <SearchInputBar inputValue={inputValue} loading={loading} onInput={handleInput} />
      <SearchSuggestions
        quickSuggestions={quickSuggestions}
        recentSearches={q ? [] : recentSearches}
        onSearch={pushSearch}
      />
      <FallbackSuggestion
        fallbackSuggestion={fallbackSuggestion}
        q={q}
        scope={scope}
        onSearch={pushSearch}
      />
      <SearchToolbar q={q} scope={scope} tabs={visibleTabs} onScopeChange={handleScopeChange} />
      <div id="search-results-start" className="scroll-mt-24">
        <ResultsSummary loading={loading} q={q} total={total} />
      </div>
      <Separator className="my-2" />
      <SearchResultsGrid items={items} loading={loading} q={q} scope={scope} />
      <SearchPagination
        loading={loading}
        page={page}
        pages={pages}
        onPageChange={handlePageChange}
      />
    </main>
  );
}
