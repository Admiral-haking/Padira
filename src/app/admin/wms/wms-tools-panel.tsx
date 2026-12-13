'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useState } from 'react';
import { Download, Lightbulb, BellRing, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { useWmsFeedback } from './wms-context';

type Alerts = {
  counts: { lowStock: number; expiring: number; overCapacity: number; staleHolds: number };
} | null;
type Suggestions = {
  slotting: Array<{ variantId: string; shipped: number }>;
  fastMovers: Array<{ variantId: string; shipped: number }>;
} | null;

export default function WmsToolsPanel() {
  const { notify } = useWmsFeedback();
  const [alerts, setAlerts] = useState<Alerts>(null);
  const [suggestions, setSuggestions] = useState<Suggestions>(null);
  const [reconciling, setReconciling] = useState(false);

  useEffect(() => {
    axiosRequest('/api/admin/wms/alerts', { credentials: 'include' })
      .then((response) => response.json())
      .then(setAlerts)
      .catch(() => undefined);
    axiosRequest('/api/admin/wms/suggestions', { credentials: 'include' })
      .then((response) => response.json())
      .then(setSuggestions)
      .catch(() => undefined);
  }, []);

  async function runReconcile() {
    setReconciling(true);
    try {
      const response = await axiosRequest('/api/admin/wms/reconcile', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'خطا در آشتی موجودی');
      notify(
        `گزارش آشتی: ${data.discrepancies?.length ?? 0} مغایرت شناسایی شد؛ اصلاح خودکار تا اتصال سفارش به WMS مسدود است.`,
        'warning',
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : 'خطا در آشتی موجودی', 'error');
    } finally {
      setReconciling(false);
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <BellRing aria-hidden="true" className="size-5 text-amber-600" />
            <h2 className="text-lg font-black">هشدارهای انبار</h2>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Badge className="border-amber-500/30 bg-amber-500/10 text-amber-800">
              کمبود موجودی: {alerts?.counts.lowStock ?? 0}
            </Badge>
            <Badge variant="destructive">نزدیک انقضا: {alerts?.counts.expiring ?? 0}</Badge>
            <Badge variant="outline" className="border-destructive/40 text-destructive">
              فراتر از ظرفیت: {alerts?.counts.overCapacity ?? 0}
            </Badge>
            <Badge variant="outline" className="border-amber-500/40 text-amber-800">
              رزرو بلاتکلیف: {alerts?.counts.staleHolds ?? 0}
            </Badge>
          </div>
          {(alerts?.counts.staleHolds ?? 0) > 0 && (
            <p className="text-sm leading-6 text-muted-foreground">
              این تعداد رزرو بیش از ۳ روز باز مانده‌اند: کالا در انبار نگه داشته شده ولی سفارشش نه
              ارسال شده و نه لغو. وضعیت سفارش‌های مربوطه را بررسی کنید تا موجودی آزاد شود.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <Lightbulb aria-hidden="true" className="size-5 text-primary" />
            <h2 className="text-lg font-black">پیشنهاد چیدمان و تأمین مجدد</h2>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            {suggestions
              ? `${suggestions.slotting.length} کالای پرگردش خارج از زون FAST شناسایی شد.`
              : 'در حال تحلیل...'}
          </p>
          {suggestions?.slotting.slice(0, 6).map((suggestion) => (
            <p key={suggestion.variantId} className="mt-2 text-sm text-muted-foreground">
              واریانت {suggestion.variantId} — خروج {suggestion.shipped} عدد در ۳۰ روز؛ پیشنهاد
              انتقال به زون FAST.
            </p>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" className="size-5 text-primary" />
            <h2 className="text-lg font-black">ابزارها و خروجی‌ها</h2>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            {(['inventory', 'balances', 'movements'] as const).map((kind) => (
              <Button key={kind} variant="outline" className="w-full" asChild>
                <a href={`/api/admin/wms/export?kind=${kind}`}>
                  <Download aria-hidden="true" />
                  {kind === 'inventory'
                    ? 'خروجی موجودی'
                    : kind === 'balances'
                      ? 'خروجی موجودی مکانی'
                      : 'خروجی حرکات'}
                </a>
              </Button>
            ))}
          </div>
          <div className="border-t pt-4">
            <Button variant="outline" onClick={runReconcile} disabled={reconciling}>
              {reconciling ? 'در حال بررسی…' : 'گزارش مغایرت موجودی (بدون اصلاح خودکار)'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
