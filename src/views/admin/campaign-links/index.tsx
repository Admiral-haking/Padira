'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PurchaseLinkPanel from '@/views/admin/labels/components/PurchaseLinkPanel';
import type { LabelSearchResponse } from '@/views/admin/labels/labels-types';
import { axiosRequest } from '@/utils/axios-request';

export default function CampaignLinksView() {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<LabelSearchResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        setError('');
        const params = new URLSearchParams({ limit: '50', page: '1' });
        if (query.trim()) params.set('q', query.trim());
        const response = await axiosRequest(`/api/admin/labels/search?${params}`, {
          credentials: 'include',
        });
        if (!response.ok) throw new Error('دریافت کالاها ناموفق بود.');
        setData((await response.json()) as LabelSearchResponse);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'خطا در دریافت کالاها.');
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 sm:py-6">
      <div className="space-y-4">
        <Card className="rounded-xl border-border bg-card shadow-none">
          <CardContent className="space-y-4 p-4 sm:p-6">
            <header>
              <h1 className="text-xl font-extrabold sm:text-2xl">مدیریت لینک‌های کمپین</h1>
              <p className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
                لینک‌های قابل ردیابی برای یک یا چند واریانت بسازید، ذخیره کنید و وضعیت آن‌ها را
                مدیریت کنید.
              </p>
            </header>
            <div className="max-w-2xl space-y-2">
              <Label htmlFor="campaign-product-search">جست‌وجوی کالا، SKU یا بارکد</Label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  id="campaign-product-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="نام کالا، کد یا بارکد را وارد کنید"
                  className="h-11 ps-10"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {error ? (
          <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
            {error}
          </Alert>
        ) : null}
        <PurchaseLinkPanel items={data?.items ?? []} />
      </div>
    </main>
  );
}
