'use client';

import { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  CircleAlert,
  CreditCard,
  LoaderCircle,
  Play,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { axiosRequest } from '@/utils/axios-request';
import useRequestCache from '@/hooks/use-request-cache';
import type {
  PaymentQualityCapabilityStatus,
  PaymentQualityGateway,
  PaymentQualityResponse,
  PaymentQualityStatus,
  SnappPayEligibilityCheckResult,
} from '@/services/payments/paymentQuality';

type ApiResponse = { data: PaymentQualityResponse };
type EligibilityResponse = { data: SnappPayEligibilityCheckResult };

const numberFormatter = new Intl.NumberFormat('fa-IR');
const dateFormatter = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });

const statusMeta = {
  healthy: {
    label: 'سالم',
    icon: CheckCircle2,
    iconClass: 'bg-success/10 text-success',
    badgeClass: 'border-success/40 bg-success/10 text-success',
    progressClass: 'bg-success',
  },
  warning: {
    label: 'نیازمند توجه',
    icon: TriangleAlert,
    iconClass: 'bg-warning/30 text-warning-foreground',
    badgeClass: 'border-warning/50 bg-warning/20 text-warning-foreground',
    progressClass: 'bg-warning',
  },
  critical: {
    label: 'بحرانی',
    icon: XCircle,
    iconClass: 'bg-destructive/10 text-destructive',
    badgeClass: 'border-destructive/40 bg-destructive/10 text-destructive',
    progressClass: 'bg-destructive',
  },
} satisfies Record<
  PaymentQualityStatus,
  {
    label: string;
    icon: LucideIcon;
    iconClass: string;
    badgeClass: string;
    progressClass: string;
  }
>;

const capabilityMeta: Record<PaymentQualityCapabilityStatus, { label: string; className: string }> =
  {
    ready: { label: 'آماده', className: 'border-success/30 bg-success/10 text-success' },
    manual: {
      label: 'دستی',
      className: 'border-warning/40 bg-warning/20 text-warning-foreground',
    },
    missing: {
      label: 'ناقص',
      className: 'border-destructive/30 bg-destructive/10 text-destructive',
    },
  };

async function fetcher(url: string): Promise<ApiResponse> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(text || 'دریافت وضعیت پرداخت‌ها ناموفق بود.');
  }
  return response.json() as Promise<ApiResponse>;
}

function formatDate(value?: string) {
  if (!value) return 'نامشخص';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'نامشخص';
  return dateFormatter.format(date);
}

function GatewayCard({ gateway }: { gateway: PaymentQualityGateway }) {
  const meta = statusMeta[gateway.status];
  const Icon = meta.icon;

  return (
    <Card className="h-full">
      <CardContent className="space-y-5 p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`grid size-11 shrink-0 place-items-center rounded-xl ${meta.iconClass}`}
            >
              <Icon aria-hidden="true" className="size-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-lg font-black">{gateway.title}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                امتیاز سلامت: {numberFormatter.format(gateway.score)} از ۱۰۰
              </p>
            </div>
          </div>
          <Badge className={`shrink-0 ${meta.badgeClass}`} variant="outline">
            {meta.label}
          </Badge>
        </div>

        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`امتیاز سلامت ${gateway.title}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={gateway.score}
        >
          <div
            className={`h-full rounded-full transition-[width] ${meta.progressClass}`}
            style={{ width: `${gateway.score}%` }}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {gateway.capabilities.map((capability) => {
            const capabilityStatus = capabilityMeta[capability.status];
            return (
              <Badge
                key={capability.key}
                className={`font-normal ${capabilityStatus.className}`}
                variant="outline"
              >
                {capability.label}: {capabilityStatus.label}
              </Badge>
            );
          })}
        </div>

        {gateway.callbackUrl ? (
          <p className="break-all text-xs text-primary" dir="ltr">
            {gateway.callbackUrl}
          </p>
        ) : null}

        {gateway.missingKeys.length ? (
          <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
            کلیدهای ناقص: {gateway.missingKeys.join(', ')}
          </Alert>
        ) : null}

        {gateway.warnings.map((warning) => (
          <Alert
            key={warning}
            className="border-warning/40 bg-warning/15 text-warning-foreground"
            role="status"
          >
            {warning}
          </Alert>
        ))}

        <div className="space-y-2 border-t pt-4">
          {gateway.capabilities.map((capability) => (
            <p key={capability.key} className="text-sm leading-6 text-muted-foreground">
              <span className="font-medium text-foreground">{capability.label}:</span>{' '}
              {capability.note}
            </p>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function PaymentQualityView() {
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(
    '/api/admin/payment-quality',
    fetcher,
    {
      refreshInterval: 60_000,
      revalidateOnFocus: false,
    },
  );
  const [amount, setAmount] = useState('10000000');
  const [eligibility, setEligibility] = useState<SnappPayEligibilityCheckResult | null>(null);
  const [running, setRunning] = useState(false);

  const quality = data?.data;

  const runEligibility = async () => {
    setRunning(true);
    try {
      const response = await axiosRequest('/api/admin/payment-quality', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gateway: 'snapppay', amountRial: Number(amount) }),
      });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(text || 'تست eligibility اسنپ‌پی ناموفق بود.');
      }
      const json = (await response.json()) as EligibilityResponse;
      setEligibility(json.data);
      toast.success(json.data.message ?? 'تست eligibility اجرا شد.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'تست eligibility اسنپ‌پی ناموفق بود.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6 lg:p-8">
      <Card className="overflow-hidden border-info/20 bg-gradient-to-bl from-info/10 via-card to-success/10">
        <CardContent className="flex flex-col justify-between gap-5 p-5 md:flex-row md:items-center md:p-8">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ShieldCheck aria-hidden="true" className="size-6 text-primary" />
              <h1 className="text-2xl font-black tracking-tight md:text-3xl">
                کنترل کیفیت پرداخت‌ها
              </h1>
            </div>
            <p className="max-w-3xl text-sm leading-6 text-muted-foreground md:text-base">
              وضعیت زرین‌پال، ترب‌پی، دیجی‌پی، ازکی‌وام و اسنپ‌پی از نظر تنظیمات، callback، verify و
              eligibility.
            </p>
            {quality ? (
              <p className="text-xs text-muted-foreground">
                آخرین بررسی: {formatDate(quality.generatedAt)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {quality ? (
              <>
                <Badge className="border-success/30 bg-success/10 text-success" variant="outline">
                  {numberFormatter.format(quality.summary.healthy)} سالم
                </Badge>
                <Badge
                  className="border-warning/40 bg-warning/20 text-warning-foreground"
                  variant="outline"
                >
                  {numberFormatter.format(quality.summary.warning)} هشدار
                </Badge>
                <Badge
                  className="border-destructive/30 bg-destructive/10 text-destructive"
                  variant="outline"
                >
                  {numberFormatter.format(quality.summary.critical)} بحرانی
                </Badge>
                <Badge variant="secondary">
                  {numberFormatter.format(quality.summary.totalMissingKeys)} کلید ناقص
                </Badge>
              </>
            ) : null}
            <Button variant="outline" onClick={() => mutate()}>
              <RefreshCw
                aria-hidden="true"
                className={`ms-2 size-4 ${isValidating ? 'animate-spin' : ''}`}
              />
              به‌روزرسانی
            </Button>
          </div>
        </CardContent>
      </Card>

      {error ? (
        <Alert role="alert" className="border-destructive/30 bg-destructive/5 text-destructive">
          {error instanceof Error ? error.message : 'دریافت وضعیت پرداخت‌ها ناموفق بود.'}
        </Alert>
      ) : null}
      {isLoading ? (
        <div
          className="h-1 w-full overflow-hidden rounded-full bg-primary/15"
          role="progressbar"
          aria-label="در حال دریافت وضعیت پرداخت‌ها"
        >
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        </div>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <CreditCard aria-hidden="true" className="size-5 text-success" />
            تست زنده eligibility اسنپ‌پی
          </CardTitle>
          <p className="text-sm leading-6 text-muted-foreground">
            این تست فقط سرویس eligible را صدا می‌زند و پرداخت یا verify واقعی انجام نمی‌دهد.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full space-y-2 sm:max-w-xs">
              <Label htmlFor="eligibility-amount">مبلغ تست به ریال</Label>
              <Input
                id="eligibility-amount"
                type="number"
                min={0}
                step={1}
                inputMode="numeric"
                dir="ltr"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            </div>
            <Button onClick={runEligibility} disabled={running}>
              {running ? (
                <LoaderCircle aria-hidden="true" className="ms-2 size-4 animate-spin" />
              ) : (
                <Play aria-hidden="true" className="ms-2 size-4" />
              )}
              اجرای تست
            </Button>
          </div>

          {eligibility ? (
            <Alert
              className={
                eligibility.ok
                  ? 'border-success/30 bg-success/10 text-success'
                  : 'border-warning/40 bg-warning/15 text-warning-foreground'
              }
              role="status"
            >
              <div className="flex items-start gap-2">
                {eligibility.ok ? (
                  <BadgeCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                )}
                <div>
                  {eligibility.message ?? 'نتیجهٔ تست دریافت شد.'}
                  {eligibility.result?.description ? ` ${eligibility.result.description}` : ''}
                </div>
              </div>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      {quality?.gateways.length ? (
        <section
          aria-label="وضعیت درگاه‌های پرداخت"
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {quality.gateways.map((gateway) => (
            <GatewayCard key={gateway.id} gateway={gateway} />
          ))}
        </section>
      ) : null}
    </main>
  );
}
