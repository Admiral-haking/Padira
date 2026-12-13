'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import { History } from 'lucide-react';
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
import WmsPagination from './wms-pagination';

type Movement = {
  _id: string;
  type: string;
  sku?: string;
  barcode?: string;
  warehouseCode: string;
  binCode?: string;
  quantityDelta: number;
  quantityAfter: number;
  createdAt: string;
};

const numberFormatter = new Intl.NumberFormat('fa-IR');
const typeLabels: Record<string, string> = {
  receipt: 'ورود',
  shipment: 'خروج',
  adjustment: 'تعدیل',
  rollback: 'برگشت',
};
const typeColor: Record<string, string> = {
  receipt: 'border-emerald-600/30 bg-emerald-600/10 text-emerald-800',
  shipment: 'border-destructive/30 bg-destructive/10 text-destructive',
  adjustment: 'border-amber-600/30 bg-amber-600/10 text-amber-800',
};

export default function WmsMovementHistory() {
  const [type, setType] = useState('all');
  const [barcode, setBarcode] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [data, setData] = useState<{ data: Movement[]; meta: { total: number } } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => setPage(0), [type, barcode, rowsPerPage]);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: String(rowsPerPage), page: String(page + 1) });
    if (type !== 'all') params.set('type', type);
    if (barcode.trim()) params.set('barcode', barcode.trim());
    return `/api/admin/wms/movements?${params.toString()}`;
  }, [type, barcode, page, rowsPerPage]);

  useEffect(() => {
    setLoading(true);
    axiosRequest(url, { credentials: 'include' })
      .then((response) => response.json())
      .then(setData)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [url]);

  const rows = data?.data ?? [];

  return (
    <Card className="overflow-hidden py-0">
      <CardHeader className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-end">
        <div className="flex flex-1 items-center gap-2 lg:pb-2">
          <History aria-hidden="true" className="size-5 text-primary" />
          <h2 className="text-lg font-black">تاریخچه حرکات موجودی</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:w-[420px]">
          <label className="space-y-1.5 text-sm font-medium">
            <span>نوع</span>
            <select
              className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="all">همه</option>
              <option value="receipt">ورود</option>
              <option value="shipment">خروج</option>
              <option value="adjustment">تعدیل</option>
              <option value="rollback">برگشت</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-medium">
            <span>بارکد</span>
            <Input dir="ltr" value={barcode} onChange={(event) => setBarcode(event.target.value)} />
          </label>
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
              <TableHead>تاریخ</TableHead>
              <TableHead>نوع</TableHead>
              <TableHead>SKU/بارکد</TableHead>
              <TableHead>مکان</TableHead>
              <TableHead>تغییر</TableHead>
              <TableHead>موجودی پس از</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((movement) => (
              <TableRow key={movement._id}>
                <TableCell className="whitespace-nowrap">
                  {new Date(movement.createdAt).toLocaleString('fa-IR')}
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className={typeColor[movement.type] ?? ''}>
                    {typeLabels[movement.type] ?? movement.type}
                  </Badge>
                </TableCell>
                <TableCell dir="ltr" className="text-start font-mono">
                  {movement.sku || movement.barcode || '-'}
                </TableCell>
                <TableCell>
                  {[movement.warehouseCode, movement.binCode].filter(Boolean).join(' / ') || '-'}
                </TableCell>
                <TableCell
                  className={`font-extrabold ${movement.quantityDelta >= 0 ? 'text-emerald-700' : 'text-destructive'}`}
                >
                  {movement.quantityDelta >= 0 ? '+' : ''}
                  {numberFormatter.format(movement.quantityDelta)}
                </TableCell>
                <TableCell>{numberFormatter.format(movement.quantityAfter)}</TableCell>
              </TableRow>
            ))}
            {!loading && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  حرکتی ثبت نشده است.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
      <WmsPagination
        count={data?.meta?.total ?? 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
      />
    </Card>
  );
}
