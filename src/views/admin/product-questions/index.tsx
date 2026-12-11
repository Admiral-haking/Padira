'use client';

import { useState } from 'react';
import { ExternalLink, LoaderCircle, MessageCircleQuestion } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { axiosRequest } from '@/utils/axios-request';
import useRequestCache from '@/hooks/use-request-cache';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';

type QuestionItem = {
  id: string;
  productSlug: string;
  productTitle?: string;
  question: string;
  askerName?: string;
  answer?: string;
  status: 'pending' | 'answered' | 'rejected';
  createdAt?: string | null;
};

type ApiResponse = { data?: QuestionItem[]; total?: number };

const fetcher = (url: string) =>
  axiosRequest(url, { credentials: 'include' }).then(async (res) => {
    if (!res.ok) throw new Error('خطا در دریافت پرسش‌ها');
    return (await res.json()) as ApiResponse;
  });

const STATUS_LABEL: Record<QuestionItem['status'], string> = {
  pending: 'در انتظار',
  answered: 'پاسخ‌داده‌شده',
  rejected: 'رد شده',
};

const STATUS_VARIANT: Record<QuestionItem['status'], 'secondary' | 'default' | 'outline'> = {
  pending: 'secondary',
  answered: 'default',
  rejected: 'outline',
};

export default function ProductQuestionsAdminView() {
  const [status, setStatus] = useState<'pending' | 'answered' | 'rejected'>('pending');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const { data, error, isLoading, mutate } = useRequestCache<ApiResponse>(
    `/api/product-questions/manage?status=${status}`,
    fetcher,
    { revalidateOnFocus: false },
  );

  const act = async (id: string, action: 'answer' | 'reject' | 'pending') => {
    try {
      const body: Record<string, unknown> = { action };
      if (action === 'answer') {
        const answer = (drafts[id] ?? '').trim();
        if (answer.length < 1) {
          toast.error('متن پاسخ را وارد کنید.');
          return;
        }
        body.answer = answer;
      }
      const res = await axiosRequest(`/api/product-questions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('عملیات ناموفق بود');
      toast.success('به‌روزرسانی شد.');
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا رخ داد');
    }
  };

  const items = data?.data ?? [];

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 sm:py-6">
      <div className="space-y-5">
        <header className="flex items-center gap-3">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary/10 text-secondary">
            <MessageCircleQuestion aria-hidden="true" className="size-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold sm:text-xl">مدیریت پرسش و پاسخ محصولات</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              پرسش مشتریان را بررسی کنید و پاسخ‌های منتشرشده را مدیریت کنید.
            </p>
          </div>
        </header>

        <Tabs value={status} onValueChange={(value) => setStatus(value as typeof status)}>
          <TabsList aria-label="فیلتر وضعیت پرسش‌ها" className="w-full justify-start sm:w-fit">
            <TabsTrigger value="pending">در انتظار</TabsTrigger>
            <TabsTrigger value="answered">پاسخ‌داده‌شده</TabsTrigger>
            <TabsTrigger value="rejected">رد شده</TabsTrigger>
          </TabsList>
        </Tabs>

        {error ? (
          <Alert className="border-destructive/30 bg-destructive/10 text-destructive">
            دریافت پرسش‌ها با خطا مواجه شد.
          </Alert>
        ) : null}

        {isLoading ? (
          <Card className="rounded-xl border-border bg-card shadow-none">
            <CardContent className="flex min-h-56 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <LoaderCircle aria-hidden="true" className="size-6 animate-spin text-secondary" />
              <span role="status">در حال دریافت پرسش‌ها…</span>
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card className="rounded-xl border-border bg-card shadow-none">
            <CardContent className="flex min-h-56 flex-col items-center justify-center gap-2 text-center">
              <MessageCircleQuestion
                aria-hidden="true"
                className="size-8 text-muted-foreground/60"
              />
              <p className="font-semibold">موردی در این وضعیت وجود ندارد.</p>
              <p className="text-sm text-muted-foreground">
                با تغییر فیلتر، وضعیت‌های دیگر را ببینید.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <Card key={item.id} className="rounded-xl border-border bg-card shadow-none">
                <CardContent className="space-y-4 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={STATUS_VARIANT[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                    <Button asChild size="sm" variant="link" className="h-auto max-w-full p-0">
                      <Link
                        href={`/product/${item.productSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-full"
                      >
                        <span className="truncate">{item.productTitle ?? item.productSlug}</span>
                        <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" />
                      </Link>
                    </Button>
                  </div>

                  <p className="whitespace-pre-wrap text-sm font-semibold leading-7">
                    {item.askerName ? (
                      <span className="text-muted-foreground">{item.askerName}: </span>
                    ) : null}
                    {item.question}
                  </p>

                  {item.answer ? (
                    <div className="rounded-lg bg-muted/50 p-3 text-sm leading-7">
                      <span className="font-semibold">پاسخ: </span>
                      <span className="text-muted-foreground">{item.answer}</span>
                    </div>
                  ) : null}

                  {item.status !== 'answered' ? (
                    <Textarea
                      aria-label={`پاسخ به پرسش ${item.askerName || item.productTitle || ''}`}
                      placeholder="پاسخ کارشناس..."
                      rows={3}
                      value={drafts[item.id] ?? ''}
                      onChange={(event) =>
                        setDrafts((current) => ({ ...current, [item.id]: event.target.value }))
                      }
                    />
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {item.status !== 'answered' ? (
                      <Button type="button" size="sm" onClick={() => act(item.id, 'answer')}>
                        ثبت پاسخ و انتشار
                      </Button>
                    ) : null}
                    {item.status !== 'rejected' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        onClick={() => act(item.id, 'reject')}
                      >
                        رد پرسش
                      </Button>
                    ) : null}
                    {item.status !== 'pending' ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => act(item.id, 'pending')}
                      >
                        بازگردانی به انتظار
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
