'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type { PageStatus } from '..';

const STATUS_LABELS: Record<PageStatus, string> = {
  published: 'منتشر شده',
  draft: 'پیش‌نویس',
  archived: 'آرشیوشده',
};

const STATUS_ORDER: PageStatus[] = ['published', 'draft', 'archived'];

interface PageStatusFiltersProps {
  currentStatuses: PageStatus[];
  q?: string;
  counts?: Record<PageStatus, number>;
}

function buildHref(statuses: PageStatus[], q?: string): string {
  const params = new URLSearchParams();
  statuses.forEach((status) => params.append('status', status));
  if (q?.trim()) params.set('q', q.trim());
  const query = params.toString();
  return query ? '/admin/pages?' + query : '/admin/pages';
}

export default function PageStatusFilters({ currentStatuses, q, counts }: PageStatusFiltersProps) {
  const active = new Set(currentStatuses);

  return (
    <section className="space-y-3" aria-label="فیلتر وضعیت">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">فیلتر وضعیت</h3>
        {active.size > 0 && (
          <Button asChild size="sm" variant="ghost" className="h-8">
            <Link href={buildHref([], q)}>حذف فیلترها</Link>
          </Button>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {STATUS_ORDER.map((status) => {
          const next = new Set(active);
          if (next.has(status)) next.delete(status);
          else next.add(status);
          const selected = active.has(status);

          return (
            <Button
              key={status}
              asChild
              size="sm"
              variant={selected ? 'secondary' : 'outline'}
              aria-pressed={selected}
              className={selected ? 'border-primary/20 bg-primary/10 text-primary hover:bg-primary/15' : ''}
            >
              <Link href={buildHref(Array.from(next), q)}>
                {STATUS_LABELS[status]}
                {counts ? (
                  <span className="ms-1 text-xs opacity-70">
                    {counts[status].toLocaleString('fa-IR')}
                  </span>
                ) : null}
              </Link>
            </Button>
          );
        })}
      </div>
    </section>
  );
}
