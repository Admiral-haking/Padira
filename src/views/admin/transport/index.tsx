'use client';

import { useMemo } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import SearchBox from '@/components/search';

import TransportTable from './components/transport-table';
import { apiFetch } from '@/utils/api';

export type TransportListItem = {
  id: string;
  name: string;
  isActive: boolean;
  pricingRows: Array<{
    destRegion?: string;
    basePrice: number;
    baseWeightLimit: number;
    baseWeightUnit: 'g' | 'kg';
    maxWeight?: number;
    label?: string;
  }>;
  updatedAt?: string;
};

type TransportResponse = {
  data?: Array<Record<string, any>>;
};

const fetcher = async (url: string): Promise<TransportResponse> => {
  return apiFetch(url, {}, 'خطا در دریافت اطلاعات حمل و نقل');
};

function mapTransport(raw: Record<string, any>): TransportListItem {
  return {
    id: raw._id?.toString?.() ?? raw.id ?? '',
    name: raw.name ?? '',
    isActive: raw.isActive ?? true,
    pricingRows: Array.isArray(raw.pricingRows)
      ? raw.pricingRows.map((row: Record<string, any>) => ({
          destRegion: row?.destRegion ?? undefined,
          basePrice: row?.basePrice ?? 0,
          baseWeightLimit: row?.baseWeightLimit ?? 0,
          baseWeightUnit: row?.baseWeightUnit ?? 'g',
          maxWeight: row?.maxWeight ?? undefined,
          label: row?.label ?? undefined,
        }))
      : [],
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt).toISOString() : undefined,
  };
}

export default function TransportAdminView({ q }: { q?: string }) {
  const { data, error, isLoading } = useRequestCache('/api/transport', fetcher);

  const items = useMemo<TransportListItem[]>(() => {
    const list = data?.data ?? [];
    const normalized = list.map(mapTransport);
    const query = q?.trim();
    if (!query) {
      return normalized;
    }
    const term = query.toLowerCase();
    return normalized.filter((transport) => transport.name.toLowerCase().includes(term));
  }, [data, q]);

  if (isLoading) {
    return (
      <main dir="rtl" className="container mx-auto max-w-6xl px-4 py-8">
        <div role="status" className="flex items-center justify-center gap-3 py-16 text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="animate-spin" />
          <span>در حال دریافت روش‌های حمل و نقل…</span>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main dir="rtl" className="container mx-auto max-w-6xl px-4 py-8">
        <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
          {error instanceof Error ? error.message : 'خطا در دریافت اطلاعات حمل و نقل'}
        </Alert>
      </main>
    );
  }

  return (
    <main dir="rtl" className="container mx-auto max-w-6xl space-y-6 px-4 py-8">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">حمل و نقل</h1>
          <p className="text-sm text-muted-foreground">روش‌ها و تعرفه‌های ارسال سفارش‌ها</p>
        </div>
        <Button asChild>
          <Link href="/admin/transport/save">
          تعریف روش جدید
          </Link>
        </Button>
      </header>

      <SearchBox
        onSearchUrl="/admin/transport"
        value={q ?? ''}
        placeholder="جست‌وجوی روش حمل و نقل…"
        className="max-w-md"
      />

      <TransportTable items={items} />
    </main>
  );
}
