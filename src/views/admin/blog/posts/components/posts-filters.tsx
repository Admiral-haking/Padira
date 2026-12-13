'use client';

import { useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import type { BlogPostStatus, BlogCategoryFilterOption } from '..';

const STATUS_LABELS: Record<BlogPostStatus, string> = {
  draft: 'پیش‌نویس',
  published: 'منتشر شده',
  archived: 'آرشیو',
};

interface PostsFiltersProps {
  statusCounts: Record<BlogPostStatus, number>;
  selectedStatuses: BlogPostStatus[];
  categories: BlogCategoryFilterOption[];
  selectedCategory: string | null;
  includeSubtree: boolean;
}

function buildParams(
  searchParams: URLSearchParams,
  updates: Record<string, string | null | undefined>,
): string {
  const next = new URLSearchParams(searchParams.toString());
  Object.entries(updates).forEach(([key, value]) => {
    if (value == null || value.length === 0) next.delete(key);
    else next.set(key, value);
  });
  next.delete('page');
  return next.toString();
}

export default function PostsFilters({
  statusCounts,
  selectedStatuses,
  categories,
  selectedCategory,
  includeSubtree,
}: PostsFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selectedSet = useMemo(() => new Set(selectedStatuses ?? []), [selectedStatuses]);

  function navigate(updates: Record<string, string | null | undefined>) {
    const query = buildParams(new URLSearchParams(searchParams?.toString()), updates);
    router.push(query ? `${pathname}?${query}` : pathname || '/', { scroll: true });
  }

  function toggleStatus(status: BlogPostStatus) {
    const next = new Set(selectedSet);
    if (next.has(status)) next.delete(status);
    else next.add(status);
    navigate({ status: next.size > 0 ? Array.from(next).join(',') : null });
  }

  function handleCategoryChange(value: string) {
    navigate({ category: value || null, ...(!value ? { subtree: null } : {}) });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="فیلتر وضعیت نوشته">
        {(Object.keys(STATUS_LABELS) as BlogPostStatus[]).map((status) => {
          const selected = selectedSet.has(status);
          return (
            <Button
              key={status}
              type="button"
              size="sm"
              variant={selected ? 'default' : 'outline'}
              aria-pressed={selected}
              onClick={() => toggleStatus(status)}
            >
              {STATUS_LABELS[status]}
              <span className={selected ? 'opacity-75' : 'text-muted-foreground'}>
                {statusCounts[status].toLocaleString('fa-IR')}
              </span>
            </Button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full space-y-1.5 sm:max-w-xs">
          <Label htmlFor="blog-category-filter">دسته‌بندی</Label>
          <Select value={selectedCategory ?? ''} onValueChange={handleCategoryChange}>
            <SelectTrigger id="blog-category-filter" aria-label="فیلتر بر اساس دسته">
              <SelectValue>
                {categories.find((category) => category.id === selectedCategory)?.name ??
                  'تمام دسته‌ها'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">تمام دسته‌ها</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {'—'.repeat(category.depth)} {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <label
          className={`flex min-h-11 items-center gap-2 rounded-md border px-3 text-sm ${
            selectedCategory ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'
          }`}
        >
          <Switch
            checked={includeSubtree}
            disabled={!selectedCategory}
            onChange={(event) => navigate({ subtree: event.target.checked ? '1' : null })}
            aria-label="شامل زیردسته‌ها"
          />
          <span>شامل زیردسته‌ها</span>
        </label>
      </div>
    </div>
  );
}
