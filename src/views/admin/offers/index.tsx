'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';

import OffersTable from './components/offers-table';
import { includesNormalizedSearch, normalizeSearchText } from '@/utils/text';
import { apiFetch } from '@/utils/api';

export type OfferListItem = {
  id: string;
  code: string;
  type: string;
  amount?: number;
  startsAt?: string;
  endsAt?: string;
  usageLimitTotal?: number;
  usageLimitPerUser?: number;
  firstOrderOnly?: boolean;
  cartRecoveryOnly?: boolean;
  isActive: boolean;
  timesRedeemed: number;
  updatedAt?: string;
};

type OffersResponse = {
  data?: Array<Record<string, any>>;
};

const fetcher = async (url: string): Promise<OffersResponse> => {
  return apiFetch(url, {}, 'خطا در دریافت اطلاعات کوپن‌ها');
};

function mapOffer(offer: Record<string, any>): OfferListItem {
  return {
    id: offer._id?.toString?.() ?? offer.id ?? '',
    code: offer.code ?? '',
    type: offer.type ?? '',
    amount: offer.amount ?? undefined,
    startsAt: offer.startsAt ? new Date(offer.startsAt).toISOString() : undefined,
    endsAt: offer.endsAt ? new Date(offer.endsAt).toISOString() : undefined,
    usageLimitTotal: offer.usageLimitTotal ?? undefined,
    usageLimitPerUser: offer.usageLimitPerUser ?? undefined,
    firstOrderOnly: offer.firstOrderOnly ?? false,
    cartRecoveryOnly: offer.cartRecoveryOnly ?? false,
    isActive: offer.isActive ?? true,
    timesRedeemed: offer.timesRedeemed ?? 0,
    updatedAt: offer.updatedAt ? new Date(offer.updatedAt).toISOString() : undefined,
  };
}

export default function OffersAdminView({ q }: { q?: string }) {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(q ?? '');
  const { data, error, isLoading } = useRequestCache('/api/offers', fetcher);

  useEffect(() => {
    setSearchValue(q ?? '');
  }, [q]);

  const items = useMemo<OfferListItem[]>(() => {
    const list = data?.data ?? [];
    const normalized = list.map(mapOffer);
    const query = normalizeSearchText(q);
    if (!query) {
      return normalized;
    }
    return normalized.filter((offer) => includesNormalizedSearch(offer.code, query));
  }, [data, q]);

  if (isLoading) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="space-y-4" aria-busy="true" aria-label="در حال بارگیری پیشنهادها">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-11 max-w-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
          {error instanceof Error ? error.message : 'خطا در دریافت اطلاعات کوپن‌ها'}
        </Alert>
      </main>
    );
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = searchValue.trim();
    router.push(query ? `/admin/offers?q=${encodeURIComponent(query)}` : '/admin/offers');
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-sm font-semibold text-muted-foreground">فروش روزمره و مناسبتی</p>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">کوپن‌ها و تخفیف‌ها</h1>
        </div>
        <Button asChild className="shrink-0">
          <Link href="/admin/offers/save">
            <Plus className="size-4" aria-hidden />
            کوپن جدید
          </Link>
        </Button>
      </header>

      <form onSubmit={submitSearch} className="mb-5" role="search">
        <Label htmlFor="offer-search" className="sr-only">
          جست‌وجوی کد تخفیف
        </Label>
        <div className="relative max-w-xl">
          <Search
            className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            id="offer-search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="جست‌وجوی کد تخفیف..."
            className="h-11 pe-10"
          />
        </div>
      </form>

      <OffersTable items={items} />
    </main>
  );
}
