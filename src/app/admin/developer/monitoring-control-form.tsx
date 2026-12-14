'use client';

import { useActionState } from 'react';
import { Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { updateDeveloperMonitoring, type DeveloperMonitoringActionState } from './actions';

export default function MonitoringControlForm({ enabled }: { enabled: boolean }) {
  const initialState: DeveloperMonitoringActionState = { error: '', success: '' };
  const [state, formAction, pending] = useActionState(updateDeveloperMonitoring, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state.error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/10 text-destructive">
          {state.error}
        </Alert>
      ) : null}
      {state.success ? (
        <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
          {state.success}
        </Alert>
      ) : null}
      <Card className="gap-0 rounded-xl py-0 shadow-none">
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Switch
              id="customer-monitoring-enabled"
              name="customerMonitoringEnabled"
              aria-labelledby="customer-monitoring-label"
              defaultChecked={enabled}
              disabled={pending}
              className="shrink-0"
            />
            <Label
              id="customer-monitoring-label"
              htmlFor="customer-monitoring-enabled"
              className="font-medium leading-7"
            >
              ثبت و مانیتورینگ رفتار مشتریان فعال باشد
            </Label>
          </div>
          <p className="break-words text-xs leading-7 text-muted-foreground">
            با خاموش کردن این گزینه، tracker عمومی سایت دیگر رویداد بازدید و مدت حضور را ثبت نمی
            کند.
          </p>
        </CardContent>
      </Card>
      <Button type="submit" variant="default" disabled={pending} className="w-full sm:w-auto">
        <Save aria-hidden="true" className="size-4" />
        ذخیره تنظیمات مانیتورینگ
      </Button>
    </form>
  );
}
