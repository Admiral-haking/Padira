'use client';

import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { useSiteConfig } from '@/hooks/admin/site-settings/hooks';
import SiteConfigForm from './site-config-form';

export default function SiteConfigSettingsView() {
  const { data, status, envSummary, envHealth, loading, error, refresh } = useSiteConfig();

  const statusBadge = loading ? (
    <Badge variant="secondary">در حال بررسی...</Badge>
  ) : status ? (
    <Badge variant="outline" className="border-success/40 text-success">
      پیکربندی کامل
    </Badge>
  ) : (
    <Badge variant="outline" className="border-warning/40 text-warning-foreground">
      پیکربندی ناقص
    </Badge>
  );

  return (
    <main className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-8 md:py-12">
      <nav aria-label="مسیر صفحه">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link href="/admin" className="transition-colors hover:text-foreground">
              داشبورد
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-medium text-foreground">
            پیکربندی سایت
          </li>
        </ol>
      </nav>

      <header className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">تنظیمات پیکربندی سایت</h1>
          <p className="max-w-[720px] text-sm leading-7 text-muted-foreground">
            کلیدهای ضروری و مقادیر پیکربندی را مدیریت کنید تا مراحل راه‌اندازی سایت تکمیل شود.
          </p>
        </div>
        {statusBadge}
      </header>

      <SiteConfigForm
        data={data}
        envSummary={envSummary}
        envHealth={envHealth}
        loading={loading}
        error={error}
        refresh={refresh}
      />
    </main>
  );
}
