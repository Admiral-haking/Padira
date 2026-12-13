'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { BlogCategoryItem, BlogViewSearchParams } from '../data';

type BlogCategoryFilterProps = {
  categories: BlogCategoryItem[];
  selectedCategory: BlogCategoryItem | null;
  searchParams: BlogViewSearchParams;
  allCount: number;
};

function buildHref(rawParams: BlogViewSearchParams, categoryPath: string | null): string {
  const params = new URLSearchParams();
  Object.entries(rawParams).forEach(([key, value]) => {
    if (key === 'page' || key === 'category') return;
    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (typeof item === 'string' && item.length > 0) params.append(key, item);
      });
      return;
    }
    if (typeof value === 'string' && value.length > 0) params.set(key, value);
  });

  if (categoryPath) params.set('category', categoryPath);
  const query = params.toString();
  return query.length > 0 ? '/blog?' + query : '/blog';
}

function CategoryLabel({ name, count }: { name: string; count: number }) {
  return (
    <>
      <span>{name}</span>
      <span className="text-[11px] opacity-75">{count.toLocaleString('fa-IR')}</span>
    </>
  );
}

export default function BlogCategoryFilter({
  categories,
  selectedCategory,
  searchParams,
  allCount,
}: BlogCategoryFilterProps) {
  return (
    <nav aria-label="فیلتر دسته‌بندی مقاله‌ها" className="flex flex-wrap gap-2">
      <Button
        asChild
        size="sm"
        variant={selectedCategory ? 'outline' : 'default'}
        className="h-9 rounded-full px-3"
      >
        <Link
          href={buildHref(searchParams, null)}
          aria-current={!selectedCategory ? 'page' : undefined}
        >
          <CategoryLabel name="همهٔ مقاله‌ها" count={allCount} />
        </Link>
      </Button>

      {categories.map((category) => {
        const isSelected = selectedCategory?.id === category.id;
        const depthIndent = category.depth > 1 ? 'ms-2' : category.depth > 0 ? 'ms-1' : '';
        const baseOpacity = 0.1 + Math.min(category.depth * 0.05, 0.3);
        const backgroundColor =
          'color-mix(in srgb, var(--primary) ' + Math.round(baseOpacity * 100) + '%, var(--card))';

        return (
          <Button
            key={category.id}
            asChild
            size="sm"
            variant={isSelected ? 'default' : 'outline'}
            className={cn(
              'h-9 rounded-full px-3',
              !isSelected && 'border-primary/20 text-primary hover:brightness-95',
              depthIndent,
            )}
            style={!isSelected ? { backgroundColor } : undefined}
          >
            <Link
              href={buildHref(searchParams, category.path)}
              aria-current={isSelected ? 'page' : undefined}
            >
              <CategoryLabel name={category.name} count={category.count} />
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}
