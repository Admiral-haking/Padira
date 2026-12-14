'use client';

import { useActionState } from 'react';
import { Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import type { PaymentGatewayControl } from '@/services/payments/paymentGatewayControls';
import { updateDeveloperPaymentGateways, type DeveloperPaymentGatewayActionState } from './actions';

interface PaymentGatewayControlFormProps {
  controls: PaymentGatewayControl[];
}

export default function PaymentGatewayControlForm({ controls }: PaymentGatewayControlFormProps) {
  const initialState: DeveloperPaymentGatewayActionState = {
    error: '',
    success: '',
  };
  const [state, formAction, pending] = useActionState(updateDeveloperPaymentGateways, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {state?.error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/10 text-destructive">
          {state.error}
        </Alert>
      ) : null}
      {state?.success ? (
        <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300">
          {state.success}
        </Alert>
      ) : null}

      <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-2">
        {controls.map((control) => (
          <Card key={control.gateway} className="min-w-0 gap-0 rounded-xl py-0 shadow-none">
            <CardContent className="flex min-w-0 flex-col justify-between gap-4 p-4 md:flex-row md:items-center sm:p-5">
              <div className="min-w-0 space-y-1">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <p className="break-words font-extrabold">{control.label}</p>
                  <Badge
                    variant={control.configured ? 'default' : 'outline'}
                    className={
                      control.configured
                        ? ''
                        : 'border-amber-500/40 text-amber-700 dark:text-amber-300'
                    }
                  >
                    {control.configured ? 'env کامل' : 'env ناقص'}
                  </Badge>
                </div>
                <p className="break-all text-xs text-muted-foreground" dir="ltr">
                  {control.gateway}
                </p>
              </div>

              <div className="flex shrink-0 flex-col gap-3 sm:flex-row md:flex-col xl:flex-row">
                <div className="flex min-w-0 items-center justify-between gap-3 sm:min-w-max">
                  <span className="text-sm leading-6">نمایش در سبد</span>
                  <Switch
                    name={`${control.gateway}:visible`}
                    aria-label={`${control.label}: نمایش در سبد`}
                    defaultChecked={control.visible}
                    disabled={pending}
                  />
                </div>
                <div className="flex min-w-0 items-center justify-between gap-3 sm:min-w-max">
                  <span className="text-sm leading-6">در دسترس برای پرداخت</span>
                  <Switch
                    name={`${control.gateway}:enabled`}
                    aria-label={`${control.label}: در دسترس برای پرداخت`}
                    defaultChecked={control.enabled}
                    disabled={pending}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Button type="submit" variant="default" disabled={pending} className="w-full sm:w-auto">
        <Save aria-hidden="true" className="size-4" />
        ذخیره تنظیمات درگاه ها
      </Button>
    </form>
  );
}
