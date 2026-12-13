'use client';

import { CircleAlert, CircleCheck, Search, TriangleAlert } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { EnvHealthSummary, EnvVariableSummary } from '@/hooks/admin/site-settings/hooks';
import EnvironmentCardSection from './environment-card-section';

interface EnvironmentVariablesCardProps {
  envSummary: EnvVariableSummary[];
  envHealth?: EnvHealthSummary | null;
}

function issueClass(status: 'error' | 'warning') {
  return status === 'error'
    ? 'border-destructive/40 bg-destructive/5 text-destructive'
    : 'border-warning/40 bg-warning/5 text-warning-foreground';
}

export default function EnvironmentVariablesCard({
  envSummary,
  envHealth,
}: EnvironmentVariablesCardProps) {
  const [query, setQuery] = useState('');
  const normalizedQuery = query.trim().toLocaleLowerCase('fa-IR');
  const filteredSummary = useMemo(
    () =>
      normalizedQuery
        ? envSummary.filter((item) =>
            [item.key, item.label, item.description, item.group]
              .filter(Boolean)
              .join(' ')
              .toLocaleLowerCase('fa-IR')
              .includes(normalizedQuery),
          )
        : envSummary,
    [envSummary, normalizedQuery],
  );

  if (!envSummary.length) return null;

  const grouped = filteredSummary.reduce<Record<string, EnvVariableSummary[]>>((acc, item) => {
    const category = item.category ?? 'core';
    if (!acc[category]) acc[category] = [];
    acc[category].push(item);
    return acc;
  }, {});

  const categoryOrder = [
    'core',
    'database',
    'auth',
    'payments',
    'marketplaces',
    'notifications',
    'ai',
    'voice',
    'network',
    'operations',
  ];
  const orderedEntries = Object.entries(grouped).sort(
    ([a], [b]) =>
      (categoryOrder.indexOf(a) === -1 ? 99 : categoryOrder.indexOf(a)) -
      (categoryOrder.indexOf(b) === -1 ? 99 : categoryOrder.indexOf(b)),
  );
  const requiredIssues = envSummary.filter((item) => item.status === 'error').length;
  const warnings = envSummary.filter((item) => item.status === 'warning').length;
  const configured = filteredSummary.filter((item) => item.present && item.status === 'ok').length;
  const criticalItems = filteredSummary.filter((item) => item.status === 'error').slice(0, 6);
  const score =
    envHealth?.score ??
    Math.max(0, Math.round((configured / Math.max(filteredSummary.length, 1)) * 100));
  const normalizedScore = Math.min(100, Math.max(0, score));

  return (
    <Card className="gap-0 rounded-xl border-border bg-primary/[0.03] p-0 shadow-none">
      <CardHeader className="gap-2 px-4 py-4 sm:px-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="space-y-1">
            <CardTitle className="text-base font-bold">وضعیت متغیرهای محیطی و امنیت</CardTitle>
            <CardDescription className="max-w-4xl text-sm leading-7">
              این صفحه رجیستری کامل و وضعیت متغیرهای محیطی را بر اساس بخش‌های مستقل نشان می‌دهد.
              مقدارهای حساس فقط به‌صورت جایگزینی امن در secret store سرور ویرایش می‌شوند؛ مقدار فعلی
              هرگز نمایش داده نمی‌شود و تغییر آن پس از restart سرویس اعمال می‌شود.
            </CardDescription>
          </div>
          <div className="w-full space-y-1 md:max-w-[220px]">
            <p className="text-xs text-muted-foreground">
              امتیاز سلامت تنظیمات: {normalizedScore.toLocaleString('fa-IR')}٪
            </p>
            <div
              role="progressbar"
              aria-label="امتیاز سلامت تنظیمات"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={normalizedScore}
              className="h-2.5 overflow-hidden rounded-full bg-warning/15"
            >
              <div
                className="h-full rounded-full bg-primary transition-[width]"
                style={{ width: `${normalizedScore}%` }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className="gap-1.5 border-success/40 text-success">
            <CircleCheck aria-hidden="true" className="size-3.5" />
            {configured.toLocaleString('fa-IR')} مورد سالم
          </Badge>
          <Badge variant="outline" className="gap-1.5 border-warning/40 text-warning-foreground">
            <TriangleAlert aria-hidden="true" className="size-3.5" />
            {warnings.toLocaleString('fa-IR')} هشدار
          </Badge>
          <Badge variant="outline" className="gap-1.5 border-destructive/40 text-destructive">
            <CircleAlert aria-hidden="true" className="size-3.5" />
            {requiredIssues.toLocaleString('fa-IR')} خطای ضروری
          </Badge>
          {envHealth?.missingRequired ? (
            <Badge variant="outline" className="border-destructive/40 text-destructive">
              {envHealth.missingRequired.toLocaleString('fa-IR')} متغیر ضروری خالی
            </Badge>
          ) : null}
        </div>

        {envHealth?.groupIssues?.map((issue) => (
          <Alert key={issue.group} role="alert" className={issueClass(issue.status)}>
            {issue.message}
          </Alert>
        ))}
        {criticalItems.length ? (
          <Alert role="alert" className={issueClass('error')}>
            موارد فوری: {criticalItems.map((item) => item.label).join('، ')}
          </Alert>
        ) : null}

        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="جست‌وجو در کلیدها، سرویس‌ها و توضیحات..."
            aria-label="جست‌وجو در متغیرهای محیطی"
            className="ps-10"
          />
        </div>
        <p className="text-xs text-muted-foreground">
          نمایش {filteredSummary.length.toLocaleString('fa-IR')} مورد از{' '}
          {envSummary.length.toLocaleString('fa-IR')} مورد
        </p>
      </CardHeader>

      <CardContent className="grid gap-3 p-4 pt-0 md:grid-cols-2 sm:p-5 sm:pt-0">
        {orderedEntries.map(([category, items]) => (
          <EnvironmentCardSection key={category} category={category} items={items} />
        ))}
        {filteredSummary.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground md:col-span-2">
            موردی با این عبارت پیدا نشد.
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
