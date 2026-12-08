'use client';

import {
  AlertCircle,
  Bell,
  CheckCircle2,
  CircleX,
  Info,
  ListChecks,
  Clock3,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerOverlay, DrawerTitle } from '@/components/ui/drawer';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import {
  dismissAlert,
  markAlertRead,
  markAllAlertsRead,
  useAdminAlerts,
} from './admin-alert-store';
import type { AdminAlertSeverity } from './admin-alerts';

const META: Record<AdminAlertSeverity, { icon: LucideIcon; label: string; className: string }> = {
  error: {
    icon: AlertCircle,
    label: 'خطا',
    className: 'border-destructive/40 bg-destructive/10 text-destructive',
  },
  warning: {
    icon: TriangleAlert,
    label: 'هشدار',
    className: 'border-warning/40 bg-warning/10 text-warning-foreground',
  },
  pending: {
    icon: Clock3,
    label: 'در انتظار',
    className: 'border-warning/40 bg-warning/10 text-warning-foreground',
  },
  reconciliation: {
    icon: ListChecks,
    label: 'بررسی مجدد',
    className: 'border-warning/40 bg-warning/10 text-warning-foreground',
  },
  success: {
    icon: CheckCircle2,
    label: 'موفق',
    className: 'border-success/40 bg-success/10 text-success-foreground',
  },
  info: {
    icon: Info,
    label: 'اطلاع',
    className: 'border-primary/30 bg-primary/10 text-foreground',
  },
};

export default function AdminAlertStack() {
  const alerts = useAdminAlerts();
  const [historyOpen, setHistoryOpen] = useState(false);
  const visible = alerts.slice(-5).reverse();
  const unreadCount = useMemo(() => alerts.filter((alert) => !alert.read).length, [alerts]);

  return (
    <>
      <section
        aria-label="اعلان‌های سیستم"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-[max(16px,env(safe-area-inset-top))] z-[70] ms-auto w-auto max-w-[410px] sm:inset-x-auto sm:end-5 sm:w-[410px]"
      >
        <div className="space-y-2">
          {visible.map((alert) => {
            const meta = META[alert.severity];
            const Icon = meta.icon;
            return (
              <Alert
                key={alert.id}
                role={alert.severity === 'error' ? 'alert' : 'status'}
                className={cn('pointer-events-auto shadow-xl', meta.className)}
              >
                <div className="flex min-w-0 items-start gap-2">
                  <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 break-words text-sm font-black">{alert.title}</p>
                      <Badge variant="outline" className="shrink-0 border-current/30 text-current">
                        {meta.label}
                      </Badge>
                    </div>
                    <p className="break-words text-sm leading-7">{alert.message}</p>
                    {alert.action ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="px-0 font-extrabold hover:bg-transparent"
                        onClick={() => markAlertRead(alert.id)}
                      >
                        {alert.action.label}
                      </Button>
                    ) : null}
                  </div>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="size-7 shrink-0 hover:bg-black/5"
                    aria-label="بستن اعلان"
                    onClick={() => dismissAlert(alert.id)}
                  >
                    <X className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </Alert>
            );
          })}
        </div>
      </section>

      <div className="fixed inset-x-3 bottom-[72px] z-[71] sm:inset-x-auto sm:end-5 sm:bottom-5">
        <div className="relative inline-flex">
          <Button
            type="button"
            size="sm"
            onClick={() => setHistoryOpen(true)}
            aria-label="مرکز اعلان‌ها"
          >
            <Bell aria-hidden="true" />
            اعلان‌ها
          </Button>
          {unreadCount ? (
            <span className="absolute -end-2 -top-2 grid min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">
              {unreadCount}
            </span>
          ) : null}
        </div>
      </div>

      <Drawer open={historyOpen} onOpenChange={setHistoryOpen}>
        <DrawerOverlay />
        <DrawerContent className="inset-y-0 end-0 top-0 bottom-0 left-auto h-full max-h-none max-w-[430px] translate-y-0 rounded-none p-5">
          <div className="flex items-center justify-between gap-2">
            <DrawerTitle className="text-lg font-black">مرکز اعلان‌ها</DrawerTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setHistoryOpen(false)}
              aria-label="بستن مرکز اعلان‌ها"
            >
              <CircleX className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={markAllAlertsRead}>
              خوانده شد
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                alerts
                  .filter((alert) => !alert.persistent)
                  .forEach((alert) => dismissAlert(alert.id))
              }
            >
              پاک‌کردن اطلاع‌ها
            </Button>
          </div>
          <Separator className="my-4" />
          {alerts.length === 0 ? (
            <p className="text-sm text-muted-foreground">اعلانی وجود ندارد.</p>
          ) : (
            <div className="space-y-2 overflow-y-auto">
              {alerts
                .slice()
                .reverse()
                .map((alert) => {
                  const meta = META[alert.severity];
                  return (
                    <Alert
                      key={alert.id}
                      className={cn('cursor-pointer', meta.className)}
                      onClick={() => markAlertRead(alert.id)}
                    >
                      <p className="font-extrabold">{alert.title}</p>
                      <p className="mt-1 break-words text-sm leading-7">{alert.message}</p>
                      {alert.jobId ? <p className="mt-1 text-xs">Job: {alert.jobId}</p> : null}
                    </Alert>
                  );
                })}
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </>
  );
}
