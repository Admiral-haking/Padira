'use client';

import Link from 'next/link';
import { LoaderCircle, Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { SearchScope, SiteSearchItem } from '../loaders';
import { TYPE_LABELS } from './search-result-card';

export function SearchInputBar({
  inputValue,
  loading,
  onInput,
}: {
  inputValue: string;
  loading: boolean;
  onInput: (value: string) => void;
}) {
  return (
    <div className="mb-4 flex items-center gap-2 rounded-xl border bg-muted/60 p-2">
      {loading ? (
        <LoaderCircle
          aria-label="در حال جست‌وجو"
          className="mx-2 size-5 shrink-0 animate-spin text-muted-foreground"
        />
      ) : (
        <Search aria-hidden="true" className="mx-2 size-5 shrink-0 text-muted-foreground" />
      )}
      <Input
        aria-label="جست‌وجو در کالاها، دسته‌بندی‌ها و محتوا"
        autoComplete="off"
        autoFocus
        placeholder="جست‌وجو در کالاها، دسته‌بندی‌ها و محتوا..."
        value={inputValue}
        onChange={(event) => onInput(event.target.value)}
        className="border-0 bg-transparent text-base shadow-none focus-visible:ring-0"
      />
    </div>
  );
}

export function SearchSuggestions({
  quickSuggestions,
  recentSearches,
  onSearch,
}: {
  quickSuggestions: SiteSearchItem[];
  recentSearches: string[];
  onSearch: (value: string) => void;
}) {
  if (!quickSuggestions.length && !recentSearches.length) return null;

  return (
    <Card className="mb-4 grid gap-4 p-4">
      {quickSuggestions.length ? <QuickSuggestions items={quickSuggestions} /> : null}
      {recentSearches.length ? <RecentSearches items={recentSearches} onSearch={onSearch} /> : null}
    </Card>
  );
}

function QuickSuggestions({ items }: { items: SiteSearchItem[] }) {
  return (
    <section className="grid gap-2">
      <h2 className="text-sm font-bold">پیشنهادهای سریع</h2>
      <div className="grid gap-1">
        {items.map((item) => (
          <Link
            key={`suggestion-${item.id}`}
            href={item.url}
            className="rounded-lg px-3 py-2 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span className="block text-sm font-semibold">{item.title}</span>
            <span className="mt-1 block text-xs text-muted-foreground">
              {TYPE_LABELS[item.entityType]}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function RecentSearches({
  items,
  onSearch,
}: {
  items: string[];
  onSearch: (value: string) => void;
}) {
  return (
    <section className="flex flex-wrap items-center gap-2">
      <h2 className="me-1 text-sm font-bold">جست‌وجوهای اخیر</h2>
      {items.map((item) => (
        <Button
          key={`recent-${item}`}
          type="button"
          size="sm"
          variant="outline"
          className="h-8 rounded-full"
          onClick={() => onSearch(item)}
        >
          {item}
        </Button>
      ))}
    </section>
  );
}

export function FallbackSuggestion({
  fallbackSuggestion,
  q,
  scope,
  onSearch,
}: {
  fallbackSuggestion: string | null;
  q: string;
  scope: SearchScope;
  onSearch: (value: string, scope: SearchScope) => void;
}) {
  if (!fallbackSuggestion || fallbackSuggestion === q) return null;

  return (
    <Card className="mb-4 border-amber-500/30 bg-amber-500/5 p-4">
      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
        <span className="text-sm text-muted-foreground">نتیجه با عبارت نزدیک‌تر پیدا شد:</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="border-amber-500/40 bg-background"
          onClick={() => onSearch(fallbackSuggestion, scope)}
        >
          {fallbackSuggestion}
        </Button>
      </div>
    </Card>
  );
}
