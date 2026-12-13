'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useState } from 'react';
import { Boxes, CalendarClock, TriangleAlert, Warehouse } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const numberFormatter = new Intl.NumberFormat('fa-IR');

type Totals = { totalSkus: number; totalUnits: number; lowStock: number };

const cards = [
  { key: 'skus', label: 'کل SKU‌ها', icon: Warehouse, color: 'border-s-primary text-primary' },
  { key: 'units', label: 'مجموع موجودی', icon: Boxes, color: 'border-s-emerald-600 text-emerald-700' },
  { key: 'low', label: 'هشدار کمبود موجودی', icon: TriangleAlert, color: 'border-s-amber-500 text-amber-700' },
  { key: 'expiring', label: 'نزدیک انقضا (۳۰ روز)', icon: CalendarClock, color: 'border-s-destructive text-destructive' },
] as const;

export default function WmsStatCards({ refreshSignal = 0 }: { refreshSignal?: number }) {
  const [totals, setTotals] = useState<Totals | null>(null);
  const [expiring, setExpiring] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      axiosRequest('/api/admin/wms/inventory?limit=1', { credentials: 'include' }).then((r) =>
        r.json(),
      ),
      axiosRequest('/api/admin/wms/expiring?days=30', { credentials: 'include' }).then((r) =>
        r.json(),
      ),
    ])
      .then(([inv, exp]) => {
        if (cancelled) return;
        setTotals(inv?.totals ?? null);
        setExpiring(Array.isArray(exp?.data) ? exp.data.length : 0);
      })
      .catch(() => undefined)
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [refreshSignal]);

  const values = {
    skus: totals?.totalSkus ?? 0,
    units: totals?.totalUnits ?? 0,
    low: totals?.lowStock ?? 0,
    expiring: expiring ?? 0,
  };

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(({ key, label, icon: Icon, color }) => (
        <Card key={key} className={`h-full border-s-4 p-4 ${color}`}>
          <CardContent className="p-0">
            <div className="flex items-center gap-3">
              <Icon aria-hidden="true" className="size-7 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground sm:text-sm">{label}</p>
                {loading ? (
                  <Skeleton className="mt-2 h-8 w-16" />
                ) : (
                  <p className="mt-1 text-2xl font-black text-foreground">
                    {numberFormatter.format(values[key])}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
