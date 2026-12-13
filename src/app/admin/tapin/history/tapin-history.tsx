'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TapinSelect } from '../tapin-ui';
import { axiosRequest, safeJson } from '@/utils/axios-request';

type Transaction = {
  id: string;
  price: number;
  pay_type_description: string;
  status: number;
  status_description: string;
  create_at: string;
};
type Task = { id: string; task_type: number; task_status: number; created_at: string };
type Result<T> = { list: T[]; total_count: number };
type Shop = { id: string; title: string };
const taskTypes: Record<number, string> = {
  0: 'ورودی اکسل',
  1: 'تغییر وضعیت گروهی',
  2: 'خروجی اکسل',
  3: 'خروجی PDF',
  4: 'ثبت گروهی',
};
const taskStatuses: Record<number, string> = {
  0: 'ثبت شده',
  1: 'در حال بررسی',
  2: 'در حال انجام',
  3: 'تکمیل شده',
  4: 'خطا',
};

function useTapinHistoryView() {
  const [tab, setTab] = useState<'transactions' | 'tasks'>('transactions');
  const [page, setPage] = useState(1);
  const [transactions, setTransactions] = useState<Result<Transaction>>({
    list: [],
    total_count: 0,
  });
  const [tasks, setTasks] = useState<Result<Task>>({ list: [], total_count: 0 });
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [shops, setShops] = useState<Shop[]>([]);
  const [shopId, setShopId] = useState('');
  useEffect(() => {
    void (async () => {
      const response = await axiosRequest('/api/admin/tapin/shops', { credentials: 'include' });
      const result = await safeJson<{ data?: { list: Shop[] } }>(response);
      if (response.ok && result.data) setShops(result.data.list);
    })();
  }, []);
  const load = useCallback(async () => {
    setLoading(true);
    const query = new URLSearchParams({ page: String(page), count: '20' });
    if (tab === 'transactions' && shopId) query.set('shopId', shopId);
    const response = await axiosRequest(`/api/admin/tapin/${tab}?${query}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const result = await safeJson<{ data?: Result<Transaction | Task> }>(response);
    if (!response.ok || result.error || !result.data)
      setError(typeof result.error === 'string' ? result.error : 'دریافت تاریخچه ناموفق بود.');
    else {
      setError('');
      if (tab === 'transactions') setTransactions(result.data as Result<Transaction>);
      else setTasks(result.data as Result<Task>);
    }
    setLoading(false);
  }, [page, shopId, tab]);
  useEffect(() => {
    void load();
  }, [load]);
  const showTask = async (id: string) => {
    const response = await axiosRequest(`/api/admin/tapin/tasks/${encodeURIComponent(id)}`, {
      credentials: 'include',
    });
    const result = await safeJson<{ data?: Record<string, unknown> }>(response);
    if (response.ok && result.data) setDetail(result.data);
    else setError(typeof result.error === 'string' ? result.error : 'دریافت جزئیات ناموفق بود.');
  };
  const downloadDetail = () => {
    if (!detail) return;
    const blob = new Blob([JSON.stringify(detail, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `tapin-task-${String(detail.id || 'result')}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const total = tab === 'transactions' ? transactions.total_count : tasks.total_count;
  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-4 p-4 sm:px-6 lg:py-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold tracking-tight">تاریخچه تاپین</h1>
        <Button variant="outline" asChild>
          <Link href="/admin/tapin">بازگشت</Link>
        </Button>
      </header>
        {error && <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">{error}</Alert>}
        <Card>
          <CardContent className="space-y-4">
            <Tabs
              value={tab}
              onValueChange={(value) => {
                setTab(value as 'transactions' | 'tasks');
                setPage(1);
              }}
            >
              <TabsList>
                <TabsTrigger value="transactions">تراکنش‌ها</TabsTrigger>
                <TabsTrigger value="tasks">Taskها</TabsTrigger>
              </TabsList>
            </Tabs>
            {tab === 'transactions' && (
              <TapinSelect
                label="فروشگاه"
                value={shopId}
                onChange={(value) => {
                  setShopId(value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'پیش‌فرض' },
                  ...shops.map((shop) => ({ value: shop.id, label: shop.title })),
                ]}
                className="my-2 max-w-xs"
              />
            )}
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  {tab === 'transactions' ? (
                    <>
                      <TableHead>مبلغ</TableHead>
                      <TableHead>روش</TableHead>
                      <TableHead>وضعیت</TableHead>
                      <TableHead>تاریخ</TableHead>
                    </>
                  ) : (
                    <>
                      <TableHead>نوع</TableHead>
                      <TableHead>وضعیت</TableHead>
                      <TableHead>تاریخ</TableHead>
                      <TableHead>جزئیات</TableHead>
                    </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {tab === 'transactions'
                  ? transactions.list.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          {Math.round(item.price / 10).toLocaleString('fa-IR')} تومان
                        </TableCell>
                        <TableCell>{item.pay_type_description}</TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={item.status === 1 ? 'border-transparent bg-emerald-600 text-white' : undefined}
                          >
                            {item.status_description}
                          </Badge>
                        </TableCell>
                        <TableCell>{item.create_at}</TableCell>
                      </TableRow>
                    ))
                  : tasks.list.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>{taskTypes[item.task_type] ?? item.task_type}</TableCell>
                        <TableCell>
                          <Badge
                            variant={item.task_status === 4 ? 'destructive' : 'secondary'}
                            className={item.task_status === 3 ? 'border-transparent bg-emerald-600 text-white' : undefined}
                          >
                            {taskStatuses[item.task_status] ?? item.task_status}
                          </Badge>
                        </TableCell>
                        <TableCell>{item.created_at}</TableCell>
                        <TableCell>
                          <Button size="sm" variant="outline" onClick={() => void showTask(item.id)}>
                            نمایش
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
            {!loading && total === 0 && (
              <Alert className="border-sky-500/25 bg-sky-500/5 text-sky-900 dark:text-sky-100">
                رکوردی وجود ندارد.
              </Alert>
            )}
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" disabled={loading || page === 1} onClick={() => setPage((old) => old - 1)}>
                قبلی
              </Button>
              <p className="text-sm text-muted-foreground">
                صفحه {page.toLocaleString('fa-IR')} از{' '}
                {Math.max(1, Math.ceil(total / 20)).toLocaleString('fa-IR')}
              </p>
              <Button
                variant="outline"
                disabled={loading || page * 20 >= total}
                onClick={() => setPage((old) => old + 1)}
              >
                بعدی
              </Button>
            </div>
          </CardContent>
        </Card>
        <Dialog
          open={Boolean(detail)}
          onOpenChange={(open) => {
            if (!open) setDetail(null);
          }}
        >
          <DialogOverlay />
          <DialogContent className="max-w-3xl space-y-4">
            <DialogTitle>جزئیات Task</DialogTitle>
            <pre className="whitespace-pre-wrap break-words rounded-md bg-muted p-4 text-xs">
              {JSON.stringify(detail, null, 2)}
            </pre>
            <div className="flex justify-end gap-2">
              <Button onClick={downloadDetail}>دریافت نتیجه</Button>
              <Button variant="outline" onClick={() => setDetail(null)}>بستن</Button>
            </div>
          </DialogContent>
        </Dialog>
    </div>
  );
}

export default function TapinHistory() {
  return useTapinHistoryView();
}
