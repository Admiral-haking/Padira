'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState } from 'react';
import { CircleCheck, Play } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

type Workflow = {
  _id: string;
  type: string;
  code: string;
  status: string;
  priority: number;
  warehouseCode: string;
  sourceRef?: string;
  notes?: string;
  lines?: Array<{ sku?: string; barcode?: string; quantity: number; status?: string }>;
  createdAt: string;
};

type WorkflowResponse = {
  items: Workflow[];
  total: number;
  page: number;
  limit: number;
};

const typeOptions = [
  'all',
  'receiving',
  'quality-control',
  'put-away',
  'transfer',
  'allocation',
  'picking',
  'packing',
  'shipping',
  'cycle-count',
  'blocked-stock',
  'replenishment',
  'iot',
  'voice-picking',
];
const statusOptions = ['all', 'open', 'planned', 'in-progress', 'blocked', 'completed', 'cancelled'];

export default function WmsWorkflowBoard() {
  const [data, setData] = useState<WorkflowResponse | null>(null);
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams({ limit: '25', type, status });
    if (q.trim()) params.set('q', q.trim());
    return `/api/admin/wms/workflows?${params.toString()}`;
  }, [q, status, type]);

  async function load() {
    setLoading(true);
    try {
      const response = await axiosRequest(url, { credentials: 'include' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'خطا در دریافت عملیات‌ها');
      setData(payload);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'خطا در دریافت عملیات‌ها',
      });
    } finally {
      setLoading(false);
    }
  }

  async function transition(id: string, nextStatus: string) {
    setMessage(null);
    const response = await axiosRequest(`/api/admin/wms/workflows/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage({ type: 'error', text: payload.error || 'تغییر وضعیت ناموفق بود' });
      return;
    }
    setMessage({ type: 'success', text: 'وضعیت عملیات بروزرسانی شد.' });
    await load();
  }

  useEffect(() => {
    void load();
  }, [url]);

  return (
    <Card className="overflow-hidden py-0">
      <CardHeader className="space-y-4 border-b p-4">
        <h2 className="text-lg font-black">تابلوی عملیات‌ها</h2>
        <div className="grid gap-3 md:grid-cols-[1fr_220px_200px]">
          <Input
            aria-label="جستجو در عملیات‌ها"
            placeholder="جستجو"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <select
            aria-label="نوع عملیات"
            className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {typeOptions.map((item) => (
              <option key={item} value={item}>
                {item === 'all' ? 'همهٔ نوع‌ها' : item}
              </option>
            ))}
          </select>
          <select
            aria-label="وضعیت عملیات"
            className="h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            {statusOptions.map((item) => (
              <option key={item} value={item}>
                {item === 'all' ? 'همهٔ وضعیت‌ها' : item}
              </option>
            ))}
          </select>
        </div>
        {message && (
          <Alert
            role={message.type === 'error' ? 'alert' : 'status'}
            className={
              message.type === 'error'
                ? 'border-destructive/40 bg-destructive/5 text-destructive'
                : 'border-emerald-600/30 bg-emerald-600/5 text-emerald-800'
            }
          >
            {message.text}
          </Alert>
        )}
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
              <TableHead>کد</TableHead>
              <TableHead>نوع</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>اولویت</TableHead>
              <TableHead>لاین‌ها</TableHead>
              <TableHead>یادداشت</TableHead>
              <TableHead>عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((item) => (
              <TableRow key={item._id}>
                <TableCell className="font-mono font-bold">{item.code}</TableCell>
                <TableCell>{item.type}</TableCell>
                <TableCell>
                  <Badge variant="outline">{item.status}</Badge>
                </TableCell>
                <TableCell>{item.priority}</TableCell>
                <TableCell>{item.lines?.length ?? 0}</TableCell>
                <TableCell>{item.notes || item.sourceRef || '-'}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={item.status === 'in-progress' || item.status === 'completed'}
                      onClick={() => transition(item._id, 'in-progress')}
                    >
                      <Play aria-hidden="true" />
                      شروع
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-emerald-600/40 text-emerald-800 hover:bg-emerald-600/10"
                      disabled={item.status === 'completed'}
                      onClick={() => transition(item._id, 'completed')}
                    >
                      <CircleCheck aria-hidden="true" />
                      تکمیل
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!loading && (data?.items?.length ?? 0) === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  عملیاتی برای نمایش پیدا نشد.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
