'use client';

import { MapPin, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CartPaymentContext({
  addressSummary,
  shippingSummary,
  onEditShipping,
}: {
  addressSummary: string;
  shippingSummary: string;
  onEditShipping: () => void;
}) {
  return (
    <aside className="hidden md:col-span-4 md:block">
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="grid grid-cols-2 gap-3">
          <section className="space-y-2 rounded-xl border border-border bg-background p-3">
            <div className="flex items-center gap-2">
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              <h3 className="text-sm font-extrabold">آدرس تحویل</h3>
            </div>
            <p className="line-clamp-2 text-xs leading-6 text-muted-foreground">
              {addressSummary || 'آدرس ثبت نشده است.'}
            </p>
            <Button
              size="sm"
              variant="link"
              onClick={onEditShipping}
              className="min-h-11 px-1 font-extrabold"
            >
              اصلاح ارسال
            </Button>
          </section>
          <section className="space-y-2 rounded-xl border border-border bg-background p-3">
            <div className="flex items-center gap-2">
              <Truck className="size-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
              <h3 className="text-sm font-extrabold">ارسال</h3>
            </div>
            <p className="text-xs leading-6 text-muted-foreground">{shippingSummary}</p>
          </section>
        </div>
      </div>
    </aside>
  );
}
