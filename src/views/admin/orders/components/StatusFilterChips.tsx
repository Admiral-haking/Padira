'use client';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { STATUS_FILTERS, type InvoiceStatus } from '../constants';

interface StatusFilterChipsProps {
  currentStatus: 'all' | InvoiceStatus;
  query?: string;
}

function buildHref(status: 'all' | InvoiceStatus, query?: string) {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (status !== 'all') params.set('status', status);
  params.set('page', '1');
  const queryString = params.toString();
  return queryString ? `/admin/orders?${queryString}` : '/admin/orders';
}

/** Neutral filter controls; selection, not status colour, is the signal here. */
export default function StatusFilterChips({ currentStatus, query }: StatusFilterChipsProps) {
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-2"
      role="group"
      aria-label="فیلتر وضعیت سفارش"
    >
      {STATUS_FILTERS.map((option) => {
        const active = currentStatus === option.value;
        return (
          <Button
            key={option.value}
            asChild
            size="sm"
            variant={active ? 'secondary' : 'outline'}
            aria-current={active ? 'page' : undefined}
            className={cn(active && 'border-accent/40 bg-accent/10 text-accent')}
          >
            <Link href={buildHref(option.value, query)}>{option.label}</Link>
          </Button>
        );
      })}
    </div>
  );
}
