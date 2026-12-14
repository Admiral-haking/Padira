'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { ReactNode } from 'react';

export type GscDashboard = {
  configured: boolean;
  proxy?: {
    configured: boolean;
    supported: boolean;
    source?: string;
    protocol?: string;
    requiresExternalXray?: boolean;
    message?: string;
  };
  lastSyncedAt?: string;
  totals: { clicks: number; impressions: number; pages: number };
  indexing: { indexed: number; notIndexed: number; error: number; unknown: number };
  opportunities: Array<{
    slug: string;
    query: string;
    position: number;
    impressions: number;
    clicks: number;
  }>;
};

export type SeoDashboard = {
  totalEntities: number;
  averageScore: number;
  byType: Array<{ type: string; count: number; averageScore: number }>;
  distribution: { good: number; medium: number; poor: number };
  autoManaged: number;
  recentTasks: number;
  gsc?: GscDashboard | null;
};

const typeLabels: Record<string, string> = {
  product: 'محصول',
  category: 'دسته‌بندی',
  page: 'صفحه',
  blog: 'مقاله',
};
const fmt = new Intl.NumberFormat('fa-IR');

function StatCard({ label, value, hint }: { label: string; value: string; hint?: ReactNode }) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-1 p-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-2xl font-black sm:text-3xl">{value}</p>
        {hint ? <p className="text-xs leading-6 text-muted-foreground">{hint}</p> : null}
      </CardContent>
    </Card>
  );
}

export function SeoOverviewPanels({ dashboard }: { dashboard: SeoDashboard }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard
          label="میانگین امتیاز سئو"
          value={`${fmt.format(dashboard.averageScore)} / ۱۰۰`}
        />
        <StatCard
          label="کل صفحات پایش‌شده"
          value={fmt.format(dashboard.totalEntities)}
          hint={`${fmt.format(dashboard.autoManaged)} مورد مدیریت خودکار`}
        />
        <StatCard
          label="وضعیت صفحات"
          value={`${fmt.format(dashboard.distribution.good)} خوب`}
          hint={`${fmt.format(dashboard.distribution.medium)} متوسط · ${fmt.format(dashboard.distribution.poor)} ضعیف`}
        />
        <StatCard label="اقدامات ۷ روز اخیر" value={fmt.format(dashboard.recentTasks)} />
      </div>
      <Card className="gap-0 rounded-xl py-0 shadow-none">
        <CardContent className="space-y-3 p-4">
          <h2 className="font-extrabold">امتیاز به تفکیک نوع</h2>
          <div className="flex flex-wrap gap-2">
            {dashboard.byType.map((row) => (
              <Badge key={row.type} variant="secondary">
                {`${typeLabels[row.type] ?? row.type}: ${fmt.format(row.averageScore)}/۱۰۰ (${fmt.format(row.count)})`}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>
      {dashboard.gsc && <GscOverviewPanel gsc={dashboard.gsc} />}
    </>
  );
}

function GscOverviewPanel({ gsc }: { gsc: GscDashboard }) {
  const proxyLabel = !gsc.proxy?.configured
    ? 'بدون proxy اختصاصی'
    : gsc.proxy.supported
      ? `Proxy فعال (${gsc.proxy.protocol})`
      : gsc.proxy.requiresExternalXray
        ? 'کلید V2Ray وارد شده؛ نیازمند Xray محلی'
        : 'Proxy نامعتبر/پشتیبانی‌نشده';

  if (!gsc.configured) {
    return (
      <Card className="gap-0 rounded-xl py-0 shadow-none">
        <CardContent className="space-y-2 p-4">
          <h2 className="font-extrabold">گوگل سرچ کنسول</h2>
          <p className="text-xs leading-6 text-muted-foreground">
            هنوز متصل نشده. برای فعال‌سازی، credential سرویس‌اکانت را در تنظیمات سایت وارد کنید.
          </p>
          <Badge
            variant="outline"
            className={
              gsc.proxy?.supported
                ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : gsc.proxy?.configured
                  ? 'border-amber-500/40 text-amber-700 dark:text-amber-300'
                  : ''
            }
          >
            {proxyLabel}
          </Badge>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="کلیک (گوگل)" value={fmt.format(gsc.totals.clicks)} />
        <StatCard label="نمایش (گوگل)" value={fmt.format(gsc.totals.impressions)} />
        <StatCard
          label="ایندکس‌شده"
          value={fmt.format(gsc.indexing.indexed)}
          hint={`${fmt.format(gsc.indexing.notIndexed)} ایندکس‌نشده · ${fmt.format(gsc.indexing.error)} خطا`}
        />
        <StatCard
          label="فرصت‌های رتبه"
          value={fmt.format(gsc.opportunities.length)}
          hint={proxyLabel}
        />
      </div>
      {gsc.opportunities.length > 0 ? (
        <Card className="gap-0 rounded-xl py-0 shadow-none">
          <CardContent className="space-y-3 p-4">
            <h2 className="font-extrabold">فرصت‌های رشد سریع (نزدیک صفحه ۱)</h2>
            <div className="space-y-1">
              {gsc.opportunities.slice(0, 10).map((o, i) => (
                <p key={`${o.slug}-${i}`} className="text-sm leading-6">
                  «{o.query}» — رتبه {fmt.format(Math.round(o.position))} ·{' '}
                  {fmt.format(o.impressions)} نمایش · {o.slug}
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
