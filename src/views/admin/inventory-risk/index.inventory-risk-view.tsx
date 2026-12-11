'use client';

import Link from 'next/link';
import { BookOpen, Boxes, BellRing, RefreshCw, ShieldCheck, TriangleAlert } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

import RiskCard from './components/RiskCard';
import RiskStatCard from './components/RiskStatCard';
import RiskTable from './components/RiskTable';
import type { useInventoryRiskController } from './index.inventory-risk-controller';

type Model = ReturnType<typeof useInventoryRiskController>;

export function renderInventoryRisk(model: Model) {
  const {
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    rows,
    allRows,
    running,
    bulkPending,
    criticalOnly,
    setCriticalOnly,
    selectedIds,
    allSelected,
    toggleRow,
    toggleAll,
    runSweep,
    bulkNotify,
  } = model;

  const hasSelection = selectedIds.length > 0;

  return (
    <main className="mx-auto w-full max-w-[1536px] space-y-5 px-4 py-4 sm:px-6 lg:py-8">
      <header className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-4 sm:p-6 md:flex-row md:items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">ریسک موجودی</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            مواردی که ممکن است باعث فروش بیش از موجودی یا sync اشتباه شوند، بر اساس ledger سایت و
            رزروها اینجا جمع شده‌اند. برای معنی هر ستون، نشانگر را روی عنوان آن نگه دارید.
          </p>
          <Button asChild size="sm" variant="link" className="mt-1 h-auto px-0">
            <Link href="/admin/help/inventory">
              <BookOpen aria-hidden="true" />
              راهنمای مفاهیم موجودی
            </Link>
          </Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            disabled={isValidating || running}
            onClick={() => void mutate()}
          >
            <RefreshCw aria-hidden="true" className={isValidating ? 'animate-spin' : undefined} />
            به‌روزرسانی
          </Button>
          <Button variant="destructive" disabled={running} onClick={() => void runSweep()}>
            <ShieldCheck aria-hidden="true" />
            اجرای بررسی و هشدار
          </Button>
        </div>
      </header>

      <Alert className="border-sky-500/30 bg-sky-500/5 text-sky-900">
        بررسی خودکار ریسک فقط هشدار و تحلیل ثبت می‌کند و هرگز موجودی یا وضعیت فروش واریانت‌ها را
        تغییر نمی‌دهد. قفل خودکار و قفل دستی غیرفعال است و وضعیت ریسک هرگز فروش واریانت را قفل
        نمی‌کند.
      </Alert>

      {error ? (
        <Alert className="border-destructive/30 bg-destructive/5 text-destructive">
          {error instanceof Error ? error.message : 'دریافت ریسک موجودی ناموفق بود.'}
        </Alert>
      ) : null}

      {isLoading ? (
        <div
          className="h-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label="در حال دریافت ریسک موجودی"
        >
          <div className="h-full w-full animate-pulse bg-primary/70" />
        </div>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-3" aria-label="خلاصه ریسک موجودی">
        <RiskStatCard
          label="کل موارد باز"
          value={data?.total ?? 0}
          color="info"
          icon={<Boxes aria-hidden="true" />}
        />
        <RiskStatCard
          label="بحرانی"
          value={data?.critical ?? 0}
          color="error"
          icon={<TriangleAlert aria-hidden="true" />}
          hint="رزرو بیش از موجودی یا فرمول ناسازگار"
        />
        <RiskStatCard
          label="هشدار"
          value={data?.warning ?? 0}
          color="warning"
          icon={<TriangleAlert aria-hidden="true" />}
        />
      </section>

      <Card className="p-3 md:p-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <Switch
                id="inventory-risk-critical-only"
                checked={criticalOnly}
                onChange={(event) => setCriticalOnly(event.target.checked)}
                aria-label="فقط ریسک بحرانی"
              />
              <Label htmlFor="inventory-risk-critical-only">فقط ریسک بحرانی</Label>
            </div>
            <Badge variant="outline">
              نمایش {rows.length} از {allRows.length}
            </Badge>
            {hasSelection ? <Badge>{selectedIds.length} ردیف انتخاب شده</Badge> : null}
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={!hasSelection || bulkPending}
            onClick={() => void bulkNotify()}
          >
            <BellRing aria-hidden="true" />
            ارسال گزارش به بله
          </Button>
        </div>
      </Card>

      <div className="hidden md:block">
        <RiskTable
          rows={rows}
          selectedIds={selectedIds}
          allSelected={allSelected}
          onToggleRow={toggleRow}
          onToggleAll={toggleAll}
        />
      </div>

      <div className="grid gap-3 md:hidden">
        {rows.map((row) => (
          <RiskCard
            key={row.variantId}
            row={row}
            selected={selectedIds.includes(row.variantId)}
            onToggleSelect={toggleRow}
          />
        ))}
        {!rows.length ? (
          <Alert className="border-emerald-500/30 bg-emerald-500/5 text-emerald-800">
            مورد ریسک باز پیدا نشد.
          </Alert>
        ) : null}
      </div>
    </main>
  );
}
