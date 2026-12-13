'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import WmsPagination from './wms-pagination';

type InventoryItem = {
  variantId: string;
  title: string;
  sku?: string;
  barcode?: string;
  quantity: number;
  trackingUnit?: string;
  lowStock: boolean;
  lastMovement?: { type: string; quantityDelta: number; warehouseCode: string };
};

type InventoryResponse = {
  items: InventoryItem[];
  total: number;
  page: number;
  limit: number;
};

const numberFormatter = new Intl.NumberFormat('fa-IR');

export default function WmsInventoryTable({ refreshSignal = 0 }: { refreshSignal?: number }) {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [requestVersion, setRequestVersion] = useState(0);
  const reqRef = useRef(0);

  // Debounce the search box so we don't fire a request on every keystroke.
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(handle);
  }, [query]);

  useEffect(() => setPage(0), [debounced, lowStockOnly, rowsPerPage]);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: String(rowsPerPage), page: String(page + 1) });
    if (debounced) params.set('q', debounced);
    if (lowStockOnly) params.set('lowStockOnly', 'true');
    return `/api/admin/wms/inventory?${params.toString()}`;
  }, [debounced, lowStockOnly, page, rowsPerPage]);

  useEffect(() => {
    const id = ++reqRef.current;
    setLoading(true);
    axiosRequest(url, { credentials: 'include' })
      .then((res) => res.json())
      .then((payload) => {
        if (id === reqRef.current) setData(payload);
      })
      .catch(() => undefined)
      .finally(() => {
        if (id === reqRef.current) setLoading(false);
      });
  }, [url, refreshSignal, requestVersion]);

  const items = data?.items ?? [];

  return (
    <Card className="overflow-hidden py-0">
      <CardHeader className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
        <Input
          className="w-full sm:max-w-md"
          type="search"
          aria-label="جستجوی کالا، SKU یا بارکد"
          placeholder="جستجوی کالا، SKU یا بارکد"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span id="wms-low-stock-label" className="text-sm">
              فقط کمبود موجودی
            </span>
            <Switch
              aria-labelledby="wms-low-stock-label"
              checked={lowStockOnly}
              onChange={(event) => setLowStockOnly(event.target.checked)}
              className="has-[:checked]:bg-primary"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setRequestVersion((value) => value + 1)}
            disabled={loading}
          >
            <RefreshCw aria-hidden="true" className={loading ? 'animate-spin' : undefined} />
            بروزرسانی
          </Button>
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
              <TableHead>کالا</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>بارکد</TableHead>
              <TableHead>موجودی</TableHead>
              <TableHead>آخرین حرکت</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && !items.length
              ? Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    <TableCell colSpan={5}>
                      <Skeleton className="h-7 w-3/4" />
                    </TableCell>
                  </TableRow>
                ))
              : items.map((item) => (
                  <TableRow key={item.variantId}>
                    <TableCell>
                      <div className="flex flex-col items-start gap-2">
                        <span className="font-bold">{item.title}</span>
                        {item.lowStock && (
                          <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-800">
                            کمبود موجودی
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{item.sku || '-'}</TableCell>
                    <TableCell dir="ltr" className="text-start font-mono">
                      {item.barcode || '-'}
                    </TableCell>
                    <TableCell className="font-black">
                      {numberFormatter.format(item.quantity)} {item.trackingUnit || ''}
                    </TableCell>
                    <TableCell>
                      {item.lastMovement
                        ? `${item.lastMovement.type} / ${numberFormatter.format(item.lastMovement.quantityDelta)} / ${item.lastMovement.warehouseCode}`
                        : '-'}
                    </TableCell>
                  </TableRow>
                ))}
            {!loading && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  موردی برای نمایش پیدا نشد.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
      <WmsPagination
        count={data?.total ?? 0}
        page={page}
        rowsPerPage={rowsPerPage}
        onPageChange={setPage}
        onRowsPerPageChange={setRowsPerPage}
      />
    </Card>
  );
}
