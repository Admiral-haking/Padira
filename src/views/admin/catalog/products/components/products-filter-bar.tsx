'use client';

import { FilterX, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { fetchProductTypeOptions, type ProductTypeOption } from './products-filter-api';
import { buildProductsFilterUrl, type ProductFilterUpdates } from './products-filter-state';

const STATUS_OPTIONS: { value: 'active' | 'draft' | 'archived'; label: string }[] = [
  { value: 'active', label: 'فعال' },
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'archived', label: 'آرشیو' },
];

/** Complete, URL-backed product search and filter bar. */
export default function ProductsFilterBar({
  q,
  status,
  productTypeId,
}: {
  q: string;
  status: string[];
  productTypeId: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [term, setTerm] = useState(q);
  const [types, setTypes] = useState<ProductTypeOption[]>([]);

  useEffect(() => {
    setTerm(q);
  }, [q]);

  useEffect(() => {
    let alive = true;
    fetchProductTypeOptions()
      .then((nextTypes) => {
        if (alive) setTypes(nextTypes);
      })
      .catch(() => null);
    return () => {
      alive = false;
    };
  }, []);

  function apply(updates: ProductFilterUpdates) {
    router.replace(buildProductsFilterUrl(searchParams?.entries() ?? [], updates));
  }

  useEffect(() => {
    const handle = setTimeout(() => {
      if (term.trim() !== q.trim()) apply({ q: term });
    }, 450);
    return () => clearTimeout(handle);
  }, [term]);

  function toggleStatus(value: string) {
    const next = status.includes(value) ? status.filter((s) => s !== value) : [...status, value];
    apply({ status: next });
  }

  const hasFilters = useMemo(
    () => Boolean(q.trim()) || status.length > 0 || Boolean(productTypeId),
    [q, status, productTypeId],
  );

  return (
    <Card
      data-ui="admin-product-filters"
      className="gap-0 border-border bg-card p-3 text-card-foreground shadow-none md:p-4"
    >
      <div className="flex min-w-0 flex-col items-stretch gap-3 md:flex-row md:flex-wrap md:items-center">
        <div className="relative min-w-0 md:max-w-[420px] md:flex-[1_1_280px]">
          <Search
            aria-hidden
            className="pointer-events-none absolute start-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') apply({ q: term });
            }}
            placeholder="جست‌وجو: عنوان، شناسه، SKU..."
            aria-label="جست‌وجوی محصولات"
            className="ps-10"
          />
        </div>

        <Select value={productTypeId} onValueChange={(value) => apply({ productTypeId: value })}>
          <SelectTrigger className="md:w-52" aria-label="نوع محصول">
            <SelectValue placeholder="همه نوع‌ها" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">همه نوع‌ها</SelectItem>
            {types.map((type) => (
              <SelectItem key={type.id} value={type.id}>
                {type.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="وضعیت محصول">
          {STATUS_OPTIONS.map((option) => {
            const active = status.includes(option.value);
            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={active ? 'secondary' : 'outline'}
                aria-pressed={active}
                className={cn(active && 'border-accent/40 bg-accent/10 text-accent')}
                onClick={() => toggleStatus(option.value)}
              >
                {option.label}
              </Button>
            );
          })}
        </div>

        <div className="flex-1" />

        {hasFilters ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="shrink-0"
            onClick={() => {
              setTerm('');
              router.replace('/admin/catalog/products');
            }}
          >
            <FilterX aria-hidden className="size-4" />
            پاک کردن فیلترها
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
