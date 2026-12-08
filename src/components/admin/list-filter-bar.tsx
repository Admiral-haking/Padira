'use client';

import { FilterX, Search } from 'lucide-react';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { faNumber } from './admin-tokens';

export type FacetOption = { value: string; label: string; count?: number };

export type Facet = {
  key: string;
  label: string;
  options: FacetOption[];
  value: string[];
  multi?: boolean;
};

export type RangeFacet = {
  key: string;
  label: string;
  min: string;
  max: string;
  unit?: string;
};

export default function ListFilterBar({
  search,
  onSearchChange,
  searchPlaceholder = 'جست‌وجو...',
  facets = [],
  ranges = [],
  onFacetChange,
  onRangeChange,
  onClear,
  right,
  resultCount,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  facets?: Facet[];
  ranges?: RangeFacet[];
  onFacetChange?: (key: string, values: string[]) => void;
  onRangeChange?: (key: string, next: { min: string; max: string }) => void;
  onClear?: () => void;
  right?: ReactNode;
  resultCount?: number;
}) {
  const activeCount =
    facets.reduce((sum, f) => sum + f.value.length, 0) +
    ranges.reduce((sum, r) => sum + (r.min.trim() ? 1 : 0) + (r.max.trim() ? 1 : 0), 0);
  const hasActive = Boolean(search.trim()) || activeCount > 0;

  function toggle(facet: Facet, value: string) {
    const has = facet.value.includes(value);
    const next =
      facet.multi === false
        ? has
          ? []
          : [value]
        : has
          ? facet.value.filter((v) => v !== value)
          : [...facet.value, value];
    onFacetChange?.(facet.key, next);
  }

  const groupLabel = (text: string) => (
    <span className="whitespace-nowrap text-xs font-bold text-muted-foreground">{text}</span>
  );

  return (
    <Card
      data-ui="admin-list-filter-bar"
      className="min-w-0 rounded-xl border-border bg-card p-3 shadow-none"
    >
      <div className="space-y-2">
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <div className="relative min-w-0 flex-1 sm:max-w-[480px]">
            <Search
              aria-hidden
              className="pointer-events-none absolute end-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-9 pe-10"
            />
          </div>
          {resultCount !== undefined ? (
            <Badge variant="outline" className="shrink-0">
              {faNumber(resultCount)} نتیجه
            </Badge>
          ) : null}
          {activeCount > 0 ? (
            <Badge className="shrink-0">{faNumber(activeCount)} فیلتر فعال</Badge>
          ) : null}
          <div className="flex-1" />
          {hasActive && onClear ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={onClear}
              className="shrink-0 whitespace-nowrap"
            >
              <FilterX aria-hidden="true" />
              پاک کردن
            </Button>
          ) : null}
          {right}
        </div>

        {facets.length > 0 || ranges.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
            {facets.map((facet, facetIndex) => (
              <div key={facet.key} className="flex flex-wrap items-center gap-1">
                {facetIndex > 0 ? (
                  <Separator orientation="vertical" className="mx-1 my-1 h-5" />
                ) : null}
                {groupLabel(facet.label)}
                {facet.options.map((opt) => {
                  const active = facet.value.includes(opt.value);
                  return (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={active ? 'secondary' : 'outline'}
                      onClick={() => toggle(facet, opt.value)}
                      aria-pressed={active}
                      className={cn('h-7 rounded-md px-2 text-xs', active && 'font-bold')}
                    >
                      {opt.count !== undefined
                        ? `${opt.label} (${faNumber(opt.count)})`
                        : opt.label}
                    </Button>
                  );
                })}
              </div>
            ))}
            {ranges.map((range, rangeIndex) => (
              <div key={range.key} className="flex flex-wrap items-center gap-1">
                {facets.length > 0 || rangeIndex > 0 ? (
                  <Separator orientation="vertical" className="mx-1 my-1 h-5" />
                ) : null}
                {groupLabel(range.unit ? `${range.label} (${range.unit})` : range.label)}
                <Input
                  type="number"
                  placeholder="از"
                  aria-label={`${range.label}؛ حداقل`}
                  value={range.min}
                  onChange={(event) =>
                    onRangeChange?.(range.key, { min: event.target.value, max: range.max })
                  }
                  min={0}
                  className="h-8 w-24 px-2 text-xs"
                />
                <span className="text-xs text-muted-foreground">تا</span>
                <Input
                  type="number"
                  placeholder="تا"
                  aria-label={`${range.label}؛ حداکثر`}
                  value={range.max}
                  onChange={(event) =>
                    onRangeChange?.(range.key, { min: range.min, max: event.target.value })
                  }
                  min={0}
                  className="h-8 w-24 px-2 text-xs"
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </Card>
  );
}
