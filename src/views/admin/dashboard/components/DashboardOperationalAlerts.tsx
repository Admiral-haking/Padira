import Link from 'next/link';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { DashboardData } from '../dashboard-helpers';

type DashboardOperationalAlertsProps = {
  dashboard?: DashboardData;
  riskSweepRunning: boolean;
  onRunRiskSweep: () => void;
};

const fa = (value: number) => value.toLocaleString('fa-IR');

export function DashboardOperationalAlerts({
  dashboard,
  riskSweepRunning,
  onRunRiskSweep,
}: DashboardOperationalAlertsProps) {
  return (
    <>
      {dashboard?.inventoryRisk && dashboard.inventoryRisk.total > 0 ? (
        <Alert
          className={`mb-5 flex flex-wrap items-center justify-between gap-2 ${
            dashboard.inventoryRisk.critical > 0
              ? 'border-destructive/40 bg-destructive/5 text-destructive'
              : 'border-warning/40 bg-warning/10 text-foreground'
          }`}
        >
          <span>
            {dashboard.inventoryRisk.critical > 0
              ? `${fa(dashboard.inventoryRisk.critical)} ریسک بحرانی موجودی فعال است.`
              : `${fa(dashboard.inventoryRisk.warning)} هشدار موجودی فعال است.`}
          </span>
          <span className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={riskSweepRunning}
              onClick={onRunRiskSweep}
            >
              {riskSweepRunning ? 'در حال بررسی…' : 'اجرای بررسی'}
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/inventory-risk">بررسی</Link>
            </Button>
          </span>
        </Alert>
      ) : null}

      {dashboard?.sla && dashboard.sla.breachedTotal > 0 ? (
        <Card
          data-ui="dashboard-sla-alert"
          className="mb-5 gap-0 border-destructive/30 bg-destructive/5 p-4 shadow-none md:p-5"
        >
          <div className="flex flex-col items-stretch justify-between gap-3 md:flex-row md:items-center">
            <div>
              <h2 className="text-base font-black">هشدار SLA عملیات</h2>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">
                {fa(dashboard.sla.breachedTotal)} مورد از زمان مجاز عبور کرده و نیاز به پیگیری دارد.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={dashboard.sla.paidNotStarted ? 'destructive' : 'outline'}>
                شروع‌نشده: {fa(dashboard.sla.paidNotStarted)}
              </Badge>
              <Badge
                variant="outline"
                className={dashboard.sla.preparationOverdue ? 'border-warning/50' : undefined}
              >
                آماده‌سازی دیرکرد: {fa(dashboard.sla.preparationOverdue)}
              </Badge>
              <Badge
                variant="outline"
                className={dashboard.sla.shippingOverdue ? 'border-warning/50' : undefined}
              >
                ارسال/تحویل دیرکرد: {fa(dashboard.sla.shippingOverdue)}
              </Badge>
              <Badge
                variant="outline"
                className={dashboard.sla.pendingPaymentOverdue ? 'border-accent/50' : undefined}
              >
                پرداخت معلق قدیمی: {fa(dashboard.sla.pendingPaymentOverdue)}
              </Badge>
              <Button asChild variant="outline">
                <Link href="/admin/orders">پیگیری سفارش‌ها</Link>
              </Button>
            </div>
          </div>
        </Card>
      ) : null}
    </>
  );
}
