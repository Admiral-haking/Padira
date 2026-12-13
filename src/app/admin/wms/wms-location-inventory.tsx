'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

type Balance = {
  _id: string;
  warehouseCode: string;
  binCode: string;
  title?: string;
  sku?: string;
  barcode?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  expiresAt?: string;
  status: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
};

type BalanceResponse = {
  items: Balance[];
  total: number;
};

const numberFormatter = new Intl.NumberFormat('fa-IR');
const statusOptions = [
  { value: 'all', label: 'همه وضعیت‌ها' },
  { value: 'available', label: 'قابل استفاده' },
  { value: 'reserved', label: 'رزرو شده' },
  { value: 'blocked', label: 'مسدود' },
  { value: 'damaged', label: 'آسیب‌دیده' },
  { value: 'qc-hold', label: 'در کنترل کیفیت' },
  { value: 'in-transit', label: 'در مسیر' },
];

const statusColor: Record<string, string> = {
  available: 'border-emerald-600/30 bg-emerald-600/10 text-emerald-800',
  reserved: 'border-blue-600/30 bg-blue-600/10 text-blue-800',
  blocked: 'border-destructive/30 bg-destructive/10 text-destructive',
  damaged: 'border-amber-600/30 bg-amber-600/10 text-amber-800',
  'qc-hold': 'border-violet-600/30 bg-violet-600/10 text-violet-800',
  'in-transit': 'border-sky-600/30 bg-sky-600/10 text-sky-800',
};

export default function WmsLocationInventory() {
  const [data, setData] = useState<BalanceResponse | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: '30', status });
    if (q.trim()) params.set('q', q.trim());
    return `/api/admin/wms/balances?${params.toString()}`;
  }, [q, status]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const response = await axiosRequest(url, { credentials: 'include' });
        const payload = await response.json();
        if (response.ok) setData(payload);
      } finally {
        setLoading(false);
      }
    }
    void load();
    window.addEventListener('wms-balances-refresh', load);
    return () => window.removeEventListener('wms-balances-refresh', load);
  }, [url]);

  const items = data?.items ?? [];

  return (
    <Card className="overflow-hidden py-0">
      <CardHeader className="space-y-4 border-b p-4">
        <h2 className="text-lg font-black">موجودی مکانی، سریال و لات</h2>
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <Input
            aria-label="جستجوی bin، SKU، بارکد، lot، serial یا مالک"
            placeholder="جستجوی bin، SKU، بارکد، lot، serial یا مالک"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <select
            aria-label="وضعیت موجودی"
            className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {statusOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </CardHeader>
      {loading && (
        <div className="h-1 w-full overflow-hidden bg-muted" aria-label="در حال بارگذاری">
          <div className="h-full w-1/3 animate-pulse bg-primary" />
        </div>
      )}
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>مکان</TableHead>
              <TableHead>کالا</TableHead>
              <TableHead>Lot / Serial</TableHead>
              <TableHead>مالک</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>موجودی</TableHead>
              <TableHead>رزرو</TableHead>
              <TableHead>قابل استفاده</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item._id}>
                <TableCell>
                  {item.warehouseCode} / {item.binCode}
                </TableCell>
                <TableCell>
                  <div className="font-bold">{item.title || item.sku || '-'}</div>
                  <div dir="ltr" className="mt-1 text-start text-sm text-muted-foreground">
                    {item.barcode || '-'}
                  </div>
                </TableCell>
                <TableCell>
                  {item.lotNo || '-'} / {item.serialNo || '-'}
                </TableCell>
                <TableCell>{item.ownerCode || 'OWN'}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={statusColor[item.status] ?? ''}>
                    {statusOptions.find((statusItem) => statusItem.value === item.status)?.label ??
                      item.status}
                  </Badge>
                </TableCell>
                <TableCell>{numberFormatter.format(item.quantity)}</TableCell>
                <TableCell>{numberFormatter.format(item.reservedQuantity)}</TableCell>
                <TableCell className="font-bold">
                  {numberFormatter.format(item.availableQuantity)}
                </TableCell>
              </TableRow>
            ))}
            {!loading && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  موجودی مکانی‌ای برای این فیلتر پیدا نشد.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
