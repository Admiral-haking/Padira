'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import {
  fetchTapinOverview,
  fetchTapinStatusReport,
  fetchTapinTask,
  runTapinSync,
} from '@/services/tapin/dashboard.api';
import { TAPIN_STATUS_LABELS as labels } from '@/services/tapin/statuses';
import { TapinDashboardHeader } from './TapinDashboardHeader';
import { TapinDashboardStats } from './TapinDashboardStats';
import { TapinDashboardAlerts } from './TapinDashboardAlerts';
import { TapinDashboardFilters, type TapinFilterValues } from './TapinDashboardFilters';
import { TapinDashboardDataSections } from './TapinDashboardDataSections';
import { type TapinOverview } from './tapin-dashboard.types';

function LabeledInput({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'number';
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={`grid min-w-0 gap-1.5 ${className ?? ''}`}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-10"
      />
    </div>
  );
}

function useTapinDashboardView() {
  const [data, setData] = useState<TapinOverview>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [orderId, setOrderId] = useState('');
  const [barcode, setBarcode] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [advanced, setAdvanced] = useState<
    Omit<TapinFilterValues, 'orderId' | 'barcode' | 'status'>
  >({
    firstName: '',
    lastName: '',
    province: '',
    city: '',
    payType: '',
    orderType: '',
    createdAt: '',
    shopId: '',
  });
  const [filters, setFilters] = useState<TapinFilterValues>({
    orderId: '',
    barcode: '',
    status: '',
    firstName: '',
    lastName: '',
    province: '',
    city: '',
    payType: '',
    orderType: '',
    createdAt: '',
    shopId: '',
  });
  const [creditAmount, setCreditAmount] = useState('');
  const [taskDetail, setTaskDetail] = useState<Record<string, unknown> | null>(null);
  const [exportFrom, setExportFrom] = useState('');
  const [exportTo, setExportTo] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    const query = new URLSearchParams({ page: String(page) });
    if (filters.orderId) query.set('orderId', filters.orderId);
    if (filters.barcode) query.set('barcode', filters.barcode);
    if (filters.status) query.set('status', filters.status);
    for (const [key, value] of Object.entries(filters))
      if (value && !query.has(key)) query.set(key, value);
    const { response, result } = await fetchTapinOverview<TapinOverview>(query);
    if (!response.ok || result.error || !result.data)
      setError(result.error || 'دریافت اطلاعات ناموفق بود.');
    else {
      setData(result.data);
      setError('');
    }
    setLoading(false);
  }, [page, filters]);
  useEffect(() => {
    void load();
  }, [load]);
  const sync = async () => {
    setLoading(true);
    const { response, result } = await runTapinSync<{ checked: number; updated: number }>();
    if (!response.ok || result.error) toast.error(result.error || 'همگام‌سازی ناموفق بود.');
    else
      toast.success(
        `${result.data?.checked ?? 0} مرسوله بررسی و ${result.data?.updated ?? 0} مورد به‌روز شد.`,
      );
    await load();
  };
  const retryFailedSync = async () => {
    setLoading(true);
    const { response, result } = await runTapinSync<{
      checked: number;
      updated: number;
      failed: number;
    }>('retry-failed');
    if (!response.ok || result.error) toast.error(result.error || 'تطبیق مجدد تاپین ناموفق بود.');
    else
      toast.success(
        `${result.data?.checked ?? 0} مورد دوباره بررسی شد؛ ${result.data?.failed ?? 0} مورد هنوز خطا دارد.`,
      );
    await load();
  };
  const bulkStatus = async (status: 1 | 2 | 80) => {
    if (!selected.length) return;
    if (!window.confirm(`وضعیت ${selected.length.toLocaleString('fa-IR')} مرسوله تغییر کند؟`))
      return;
    setLoading(true);
    const response = await axiosRequest('/api/admin/tapin/bulk-status', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selected, status, shopId: advanced.shopId || undefined }),
    });
    const result = await safeJson(response);
    if (!response.ok || result.error) toast.error(result.error || 'عملیات گروهی ناموفق بود.');
    else {
      const syncResult = result.sync as { updated?: number; failed?: number } | undefined;
      toast.success(
        `درخواست ثبت شد؛ وضعیت داخلی ${syncResult?.updated ?? 0} مرسوله به‌روزرسانی شد` +
          (syncResult?.failed ? ` و ${syncResult.failed} مورد نیازمند بررسی است.` : '.'),
      );
      setSelected([]);
    }
    await load();
  };
  const createCreditPayment = async () => {
    const toman = Number(creditAmount);
    if (!Number.isFinite(toman) || toman < 1_000) return toast.error('حداقل مبلغ ۱٬۰۰۰ تومان است.');
    if (!window.confirm(`${toman.toLocaleString('fa-IR')} تومان به کیف پول افزوده شود؟`)) return;
    const response = await axiosRequest('/api/admin/tapin/credit-payment', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ price: Math.round(toman * 10), shopId: advanced.shopId || undefined }),
    });
    const result = await safeJson<{ data?: { url: string } }>(response);
    if (!response.ok || result.error || !result.data?.url)
      return toast.error(result.error || 'ساخت لینک پرداخت ناموفق بود.');
    window.location.assign(result.data.url);
  };
  const showTask = async (id: string) => {
    const { response, result } = await fetchTapinTask<Record<string, unknown>>(id);
    if (!response.ok || result.error || !result.data)
      toast.error(result.error || 'دریافت Task ناموفق بود.');
    else setTaskDetail(result.data);
  };
  const downloadExport = async (type: 'labels' | 'barcodes' | 'invoices') => {
    const orderIds = (data?.remote.list ?? [])
      .filter((item) => selected.includes(item.id))
      .map((item) => item.order_id);
    if (type === 'invoices' && !orderIds.length) return toast.error('حداقل یک مرسوله انتخاب کنید.');
    if (type !== 'invoices' && (!exportFrom || !exportTo))
      return toast.error('بازه تاریخ را وارد کنید.');
    const response = await axiosRequest('/api/admin/tapin/exports', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        type === 'invoices'
          ? { type, orderIds, shopId: advanced.shopId || undefined }
          : {
              type,
              fromDate: exportFrom,
              toDate: exportTo,
              shopId: advanced.shopId || undefined,
            },
      ),
    });
    if (!response.ok) {
      const result = await safeJson(response);
      return toast.error(result.error || 'دریافت خروجی ناموفق بود.');
    }
    const url = URL.createObjectURL(await response.blob());
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `tapin-${type}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const querySelectedStatuses = async () => {
    if (!selected.length) return toast.error('حداقل یک مرسوله انتخاب کنید.');
    const response = await axiosRequest('/api/admin/tapin/bulk-status/query', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selected, shopId: advanced.shopId || undefined }),
    });
    const result = await safeJson<{ data?: Record<string, unknown> }>(response);
    if (!response.ok || result.error || !result.data)
      toast.error(typeof result.error === 'string' ? result.error : 'دریافت وضعیت‌ها ناموفق بود.');
    else setTaskDetail(result.data);
  };
  const showStatusReport = async () => {
    if (!exportFrom || !exportTo) return toast.error('بازه تاریخ را وارد کنید.');
    const query = new URLSearchParams({ fromDate: exportFrom, toDate: exportTo });
    if (advanced.shopId) query.set('shopId', advanced.shopId);
    const { response, result } = await fetchTapinStatusReport<Record<string, unknown>>(query);
    if (!response.ok || result.error || !result.data)
      toast.error(typeof result.error === 'string' ? result.error : 'دریافت گزارش ناموفق بود.');
    else setTaskDetail(result.data);
  };
  return (
    <div className="mx-auto w-full max-w-[1536px] space-y-4 p-4 sm:px-6 lg:py-6">
        <TapinDashboardHeader
          loading={loading}
          syncFailures={data?.syncFailures}
          onSync={sync}
          onRetry={retryFailedSync}
        />
        <TapinDashboardAlerts
          error={error}
          warnings={data?.warnings}
          syncHealth={data?.syncHealth}
        />
        <TapinDashboardFilters
          query={{ orderId, barcode, status: statusFilter }}
          advanced={advanced}
          shops={data?.shops.list ?? []}
          onQueryChange={(key, value) => {
            if (key === 'orderId') setOrderId(value);
            if (key === 'barcode') setBarcode(value);
            if (key === 'status') setStatusFilter(value);
          }}
          onAdvancedChange={(key, value) => setAdvanced((old) => ({ ...old, [key]: value }))}
          onApply={() => {
            setPage(1);
            setFilters({ orderId, barcode, status: statusFilter, ...advanced });
          }}
          onClear={() => {
            setOrderId('');
            setBarcode('');
            setStatusFilter('');
            const empty = {
              firstName: '',
              lastName: '',
              province: '',
              city: '',
              payType: '',
              orderType: '',
              createdAt: '',
              shopId: '',
            };
            setAdvanced(empty);
            setFilters({ orderId: '', barcode: '', status: '', ...empty });
          }}
        />
        <TapinDashboardStats
          items={[
            [
              'اعتبار کیف پول',
              `${Math.round((data?.credit ?? 0) / 10).toLocaleString('fa-IR')} تومان`,
            ],
            ['مرسوله‌های متصل', (data?.linked ?? 0).toLocaleString('fa-IR')],
            ['مرسوله‌های فعال', (data?.active ?? 0).toLocaleString('fa-IR')],
            ['خطاهای همگام‌سازی', (data?.syncFailures ?? 0).toLocaleString('fa-IR')],
            ['کل مرسوله‌های تاپین', (data?.remote.total_count ?? 0).toLocaleString('fa-IR')],
            ['مشتریان تاپین', (data?.customers.total_count ?? 0).toLocaleString('fa-IR')],
            ['کارکنان تاپین', (data?.employees.total_count ?? 0).toLocaleString('fa-IR')],
          ]}
        />
        {data?.shop ? (
          <Alert
            className={
              data.shop.status_display === 'فعال'
                ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-900 dark:text-emerald-100'
                : 'border-amber-500/30 bg-amber-500/5 text-amber-900 dark:text-amber-100'
            }
          >
            فروشگاه «{data.shop.title}» — {data.shop.status_display || 'وضعیت نامشخص'} — مدیر:{' '}
            {data.shop.owner_first_name} {data.shop.owner_last_name} ({data.shop.owner_mobile})
          </Alert>
        ) : null}
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-5 sm:flex-row sm:items-end">
              <p className="pb-2 font-semibold">افزایش اعتبار کیف پول</p>
              <LabeledInput
                type="number"
                label="مبلغ (تومان)"
                value={creditAmount}
                onChange={setCreditAmount}
                className="w-full sm:max-w-56"
              />
              <Button onClick={createCreditPayment}>
                رفتن به درگاه تاپین
              </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>آخرین مرسوله‌ها</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={!selected.length || loading}
                onClick={() => bulkStatus(1)}
              >
                آماده چاپ گروهی
              </Button>
              <Button
                size="sm"
                disabled={!selected.length || loading}
                onClick={() => bulkStatus(2)}
              >
                آماده ارسال گروهی
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={!selected.length || loading}
                onClick={() => bulkStatus(80)}
              >
                حذف گروهی
              </Button>
              <Button
                size="sm"
                disabled={!selected.length}
                onClick={() => void downloadExport('invoices')}
              >
                فاکتور گروهی
              </Button>
              <Button
                size="sm"
                disabled={!selected.length}
                onClick={() => void querySelectedStatuses()}
              >
                استعلام وضعیت انتخاب‌ها
              </Button>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <LabeledInput
                label="از تاریخ شمسی"
                value={exportFrom}
                placeholder="1404-01-01"
                onChange={setExportFrom}
              />
              <LabeledInput
                label="تا تاریخ شمسی"
                value={exportTo}
                placeholder="1404-01-31"
                onChange={setExportTo}
              />
              <Button variant="outline" onClick={() => void downloadExport('labels')}>
                لیبل‌های بازه
              </Button>
              <Button variant="outline" onClick={() => void downloadExport('barcodes')}>
                بارکدهای بازه
              </Button>
              <Button variant="outline" onClick={() => void showStatusReport()}>
                گزارش تغییر وضعیت
              </Button>
            </div>
            <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 px-2" />
                    <TableHead>شناسه</TableHead>
                    <TableHead>گیرنده</TableHead>
                    <TableHead>موبایل</TableHead>
                    <TableHead>بارکد</TableHead>
                    <TableHead>وضعیت</TableHead>
                    <TableHead>تاریخ</TableHead>
                    <TableHead>اقلام</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(data?.remote.list ?? []).map((order) => (
                    <TableRow key={order.id}>
                      <TableCell className="w-12 px-2">
                        <Checkbox
                          checked={selected.includes(order.id)}
                          onChange={(event) =>
                            setSelected((items) =>
                              event.target.checked
                                ? [...items, order.id]
                                : items.filter((id) => id !== order.id),
                            )
                          }
                        />
                      </TableCell>
                      <TableCell>{order.order_id}</TableCell>
                      <TableCell>
                        {order.first_name} {order.last_name}
                      </TableCell>
                      <TableCell dir="ltr">{order.mobile}</TableCell>
                      <TableCell dir="ltr">{order.barcode || '—'}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{labels[order.status] ?? `کد ${order.status}`}</Badge>
                      </TableCell>
                      <TableCell>{order.created_at}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" asChild>
                          <a
                            target="_blank"
                            rel="noreferrer"
                            href={`/api/admin/tapin/order-items/${order.order_id}`}
                          >
                            اقلام
                          </a>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
            </Table>
            {!loading && !data?.remote.list.length ? (
              <Alert className="mt-4 border-sky-500/25 bg-sky-500/5 text-sky-900 dark:text-sky-100">
                مرسوله‌ای وجود ندارد. برای ثبت، از <Link href="/admin/orders">سفارش‌ها</Link> وارد
                جزئیات سفارش شوید.
              </Alert>
            ) : null}
            <div className="mt-4 flex items-center justify-center gap-2">
              <Button disabled={loading || page <= 1} onClick={() => setPage((value) => value - 1)}>
                صفحه قبل
              </Button>
              <p className="text-sm text-muted-foreground">صفحه {page.toLocaleString('fa-IR')}</p>
              <Button
                disabled={loading || page * 20 >= (data?.remote.total_count ?? 0)}
                onClick={() => setPage((value) => value + 1)}
              >
                صفحه بعد
              </Button>
            </div>
          </CardContent>
        </Card>
        <TapinDashboardDataSections
          data={data}
          loading={loading}
          onTaskClick={(id) => void showTask(id)}
        />
        <Dialog
          open={Boolean(taskDetail)}
          onOpenChange={(open) => {
            if (!open) setTaskDetail(null);
          }}
        >
          <DialogOverlay />
          <DialogContent className="max-w-3xl space-y-4">
            <DialogTitle>جزئیات Task تاپین</DialogTitle>
            <pre
              dir="ltr"
              className="whitespace-pre-wrap break-words rounded-md bg-muted p-4 text-xs"
            >
              {taskDetail ? JSON.stringify(taskDetail, null, 2) : ''}
            </pre>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setTaskDetail(null)}>بستن</Button>
            </div>
          </DialogContent>
        </Dialog>
    </div>
  );
}

export default function TapinDashboard() {
  return useTapinDashboardView();
}
