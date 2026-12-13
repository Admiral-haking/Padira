'use client';

import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CirclePlus,
  Download,
  Eye,
  History,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { AuditAction, AuditLogItem, AuditSeverity } from './audit-logs-types';
import {
  actionMeta,
  severityMeta,
  dateRangeOptions,
  entityLabel,
  entityLabels,
  formatDate,
  formatRelativeDate,
  humanFieldLabel,
  metaString,
  roleLabels,
} from './audit-logs-helpers';
import DetailDialog from './components/DetailDialog';
import { AlertsPanel, DailyActivity, StatCard, TopActors } from './components/AuditPanels';

import type { useAuditLogsViewController } from './index.audit-logs-view-controller';

type Model = ReturnType<typeof useAuditLogsViewController>;
type FilterOption = { value: string; label: string };

function FilterSelect({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  className?: string;
}) {
  const id = `audit-filter-${label.replace(/\s+/g, '-')}`;
  const emptyValue = '__audit_empty_filter__';
  const selectedLabel = options.find((option) => option.value === value)?.label ?? label;

  return (
    <div className={`min-w-0 space-y-1.5 ${className ?? ''}`}>
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value || emptyValue}
        onValueChange={(selected) => onChange(selected === emptyValue ? '' : selected)}
      >
        <SelectTrigger id={id} className="h-10">
          <SelectValue>{selectedLabel}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value || emptyValue} value={option.value || emptyValue}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function FilterText({
  label,
  value,
  onChange,
  type = 'text',
  dir,
  placeholder,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'date';
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
  className?: string;
}) {
  const id = `audit-filter-${label.replace(/\s+/g, '-')}`;
  return (
    <div className={`min-w-0 space-y-1.5 ${className ?? ''}`}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        dir={dir}
        placeholder={placeholder}
        className="h-10"
      />
    </div>
  );
}

function actionBadgeClass(color: string) {
  if (color === 'success') return 'border-success/40 bg-success/10 text-success';
  if (color === 'info') return 'border-sky-600/30 bg-sky-600/10 text-sky-700';
  if (color === 'warning') return 'border-warning/40 bg-warning/20 text-warning-foreground';
  if (color === 'error') return 'border-destructive/30 bg-destructive/10 text-destructive';
  return 'border-border bg-secondary text-secondary-foreground';
}

function PaginationControls({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const end = Math.min(totalPages, Math.max(page + 2, 5));
  const visiblePages = Array.from({ length: Math.max(0, end - start + 1) }, (_, index) => start + index);
  if (!visiblePages.includes(1)) visiblePages.unshift(1);
  if (!visiblePages.includes(totalPages)) visiblePages.push(totalPages);

  return (
    <nav aria-label="صفحه‌های گزارش فعالیت" className="flex flex-wrap items-center justify-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="صفحهٔ قبل"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        <ChevronRight aria-hidden="true" />
        قبلی
      </Button>
      {visiblePages.map((number, index) => (
        <span key={number} className="contents">
          {index > 0 && number - visiblePages[index - 1] > 1 ? (
            <span aria-hidden="true" className="px-1 text-muted-foreground">…</span>
          ) : null}
          <Button
            type="button"
            variant={number === page ? 'default' : 'outline'}
            size="sm"
            aria-label={`صفحه ${number}`}
            aria-current={number === page ? 'page' : undefined}
            onClick={() => onPageChange(number)}
          >
            {number}
          </Button>
        </span>
      ))}
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label="صفحهٔ بعد"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        بعدی
        <ChevronLeft aria-hidden="true" />
      </Button>
    </nav>
  );
}

export function renderAuditLogsView(model: Model) {
  const {
    page,
    setPage,
    q,
    setQ,
    action,
    setAction,
    entity,
    setEntity,
    severity,
    setSeverity,
    dateRange,
    setDateRange,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    actorPhone,
    setActorPhone,
    actorRole,
    setActorRole,
    ip,
    setIp,
    requestId,
    setRequestId,
    routeFilter,
    setRouteFilter,
    method,
    setMethod,
    suspiciousOnly,
    setSuspiciousOnly,
    selected,
    setSelected,
    data,
    error,
    isLoading,
    stats,
    exportUrl,
    resetFilters,
    shareFilters,
    liveTail,
    setLiveTail,
    savedPresets,
    saveCurrentPreset,
    loadPreset,
    deletePreset,
  } = model;

  const entityOptions = new Map<string, string>(Object.entries(entityLabels));
  (data?.entities ?? []).forEach((item) => {
    if (item.entity) entityOptions.set(item.entity, entityLabel(item.entity));
  });
  const actionOptions = (Object.keys(actionMeta) as AuditAction[]).map((key) => ({
    value: key,
    label: actionMeta[key].label,
  }));
  const entityFilterOptions = Array.from(entityOptions.entries()).map(([value, label]) => ({
    value,
    label,
  }));
  const severityOptions = (Object.keys(severityMeta) as AuditSeverity[]).map((key) => ({
    value: key,
    label: severityMeta[key].label,
  }));
  const allOption = { value: '', label: 'همه' };

  return (
    <main
      dir="rtl"
      className="container mx-auto max-w-screen-2xl space-y-5 px-4 py-6"
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        const isTyping =
          target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
        if (event.key === '/' && !isTyping) {
          event.preventDefault();
          event.currentTarget
            .querySelector<HTMLInputElement>('input[aria-label="جست‌وجوی فعالیت‌ها"]')
            ?.focus();
        }
        if (event.key === 'Escape' && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      }}
    >
      <header className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-2">
          <History aria-hidden="true" className="size-5 text-primary" />
          <div>
            <h1 className="text-xl font-black">گزارش فعالیت کاربران</h1>
            <p className="text-sm text-muted-foreground">جست‌وجو و بررسی تغییرهای انجام‌شده در پنل</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={exportUrl}>
              <Download aria-hidden="true" /> خروجی CSV
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={exportUrl.replace('export=csv', 'export=json')}>
              <Download aria-hidden="true" /> خروجی JSON
            </a>
          </Button>
          <Button asChild size="sm" variant="outline">
            <a href={exportUrl.replace('export=csv', 'export=text')}>
              <Download aria-hidden="true" /> خروجی متن
            </a>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={shareFilters}>
            اشتراک فیلترها
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={saveCurrentPreset}>
            ذخیرهٔ فیلتر
          </Button>
          <details className="relative">
            <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-md border bg-background px-3 text-sm font-medium hover:bg-accent">
              فیلترهای ذخیره‌شده
              <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
            </summary>
            <div className="absolute end-0 top-full z-30 mt-1 min-w-56 rounded-md border bg-card p-1 shadow-lg">
              {savedPresets.length ? (
                savedPresets.map((preset) => (
                  <div key={preset.name} className="flex items-center gap-1">
                    <button
                      type="button"
                      className="min-w-0 flex-1 truncate rounded-sm px-3 py-2 text-start text-sm hover:bg-accent"
                      onClick={() => loadPreset(preset.query)}
                    >
                      {preset.name}
                    </button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`حذف فیلتر ${preset.name}`}
                      onClick={() => deletePreset(preset.name)}
                    >
                      <Trash2 aria-hidden="true" className="size-4 text-destructive" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="px-3 py-2 text-sm text-muted-foreground">فیلتری ذخیره نشده است.</p>
              )}
            </div>
          </details>
          <div className="flex items-center gap-2 rounded-md border px-3 py-1.5">
            <Label htmlFor="audit-live-tail" className="cursor-pointer text-sm">
              نمای زنده
            </Label>
            <Switch
              id="audit-live-tail"
              checked={liveTail}
              onChange={(event) => setLiveTail(event.currentTarget.checked)}
              aria-label="به‌روزرسانی زندهٔ فعالیت کاربران"
            />
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={resetFilters}>
            پاک‌کردن فیلترها
          </Button>
        </div>
      </header>

      <section aria-label="خلاصهٔ فعالیت‌ها" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <StatCard title="کل فعالیت‌ها" value={stats.total} colorKey="primary" icon={<Activity aria-hidden="true" />} />
        <StatCard title="افزودن" value={stats.create} colorKey="success" icon={<CirclePlus aria-hidden="true" />} />
        <StatCard title="ویرایش" value={stats.update} colorKey="info" icon={<Pencil aria-hidden="true" />} />
        <StatCard title="حذف" value={stats.delete} colorKey="error" icon={<Trash2 aria-hidden="true" />} />
        <StatCard title="هشدارها" value={stats.suspicious} colorKey="warning" icon={<AlertTriangle aria-hidden="true" />} />
        <StatCard title="اهمیت بالا" value={stats.high ?? 0} colorKey="warning" icon={<ShieldAlert aria-hidden="true" />} />
        <StatCard title="بحرانی" value={stats.critical} colorKey="error" icon={<AlertTriangle aria-hidden="true" />} />
      </section>

      <section className="grid items-start gap-4 xl:grid-cols-12">
        <Card className="sticky top-2 z-10 shadow-sm xl:col-span-8">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">فیلترهای گزارش</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            <div className="col-span-2 space-y-1.5 sm:col-span-3 xl:col-span-2">
              <Label htmlFor="audit-search">جست‌وجو (کاربر، خلاصه، مورد)</Label>
              <div className="relative">
                <Search aria-hidden="true" className="absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="audit-search"
                  aria-label="جست‌وجوی فعالیت‌ها"
                  value={q}
                  onChange={(event) => setQ(event.target.value)}
                  className="h-10 pe-9"
                />
              </div>
            </div>
            <FilterSelect label="نوع اقدام" value={action} onChange={setAction} options={[allOption, ...actionOptions]} />
            <FilterSelect label="نوع مورد" value={entity} onChange={setEntity} options={[allOption, ...entityFilterOptions]} />
            <FilterSelect label="اهمیت" value={severity} onChange={setSeverity} options={[allOption, ...severityOptions]} />
            <FilterSelect label="زمان" value={dateRange} onChange={setDateRange} options={dateRangeOptions} />
            {dateRange === 'custom' ? (
              <>
                <FilterText label="از" type="date" value={fromDate} onChange={setFromDate} />
                <FilterText label="تا" type="date" value={toDate} onChange={setToDate} />
              </>
            ) : null}
            <FilterText label="موبایل" value={actorPhone} onChange={setActorPhone} />
            <FilterSelect
              label="نقش کاربر"
              value={actorRole}
              onChange={setActorRole}
              options={[allOption, ...Object.entries(roleLabels).map(([value, label]) => ({ value, label }))]}
            />
            <FilterText label="IP" value={ip} onChange={setIp} dir="ltr" />
            <FilterText label="شناسهٔ درخواست" value={requestId} onChange={setRequestId} dir="ltr" />
            <FilterText label="Route" value={routeFilter} onChange={setRouteFilter} dir="ltr" />
            <FilterSelect
              label="Method"
              value={method}
              onChange={setMethod}
              options={[allOption, ...['GET', 'POST', 'PATCH', 'PUT', 'DELETE'].map((value) => ({ value, label: value }))]}
            />
            <FilterSelect
              label="مشکوک"
              value={suspiciousOnly}
              onChange={setSuspiciousOnly}
              options={[allOption, { value: '1', label: 'فقط هشدارها' }]}
            />
          </CardContent>
        </Card>
        <div className="space-y-4 xl:col-span-4">
          <TopActors actors={data?.topActors ?? []} />
          <AlertsPanel alerts={data?.alerts ?? []} />
          <Card className="shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">مسیرهای پرتکرار (۷ روز اخیر)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {(data?.topRoutes ?? []).map((item) => (
                <Button
                  key={item.route}
                  type="button"
                  variant="ghost"
                  className="h-auto w-full justify-between px-2 py-2"
                  onClick={() => setRouteFilter(item.route)}
                >
                  <span dir="ltr" className="truncate text-xs">{item.route}</span>
                  <Badge variant="secondary">{item.count}</Badge>
                </Button>
              ))}
              {!(data?.topRoutes ?? []).length ? (
                <p className="text-sm text-muted-foreground">مسیری ثبت نشده است.</p>
              ) : null}
            </CardContent>
          </Card>
          <DailyActivity days={data?.daily ?? []} />
        </div>
      </section>

      <Card className="gap-0 overflow-hidden py-0 shadow-none">
        {isLoading ? (
          <div role="status" aria-label="در حال دریافت فعالیت‌ها" className="h-1 overflow-hidden bg-muted">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        ) : null}
        {error ? (
          <div role="alert" className="flex items-center gap-2 p-5 text-sm text-destructive">
            <AlertTriangle aria-hidden="true" className="size-4" />
            {(error as Error).message}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table className="min-w-[1080px]">
              <TableHeader className="sticky top-0 z-[2] bg-card">
                <TableRow>
                  <TableHead>زمان</TableHead>
                  <TableHead>کاربر</TableHead>
                  <TableHead>اقدام</TableHead>
                  <TableHead>اهمیت</TableHead>
                  <TableHead>مورد</TableHead>
                  <TableHead>خلاصه</TableHead>
                  <TableHead className="text-center">جزئیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.data ?? []).map((item, rowIndex) => (
                  <TableRow
                    key={item.id}
                    tabIndex={0}
                    aria-label={`فعالیت ${actionMeta[item.action].label}: ${item.summary || item.entityLabel || item.entity}`}
                    className={`border-s-2 ${item.suspicious ? 'border-s-warning bg-warning/10' : item.severity === 'critical' ? 'border-s-destructive bg-destructive/5' : 'border-s-transparent'}`}
                    style={{ contentVisibility: 'auto', containIntrinsicSize: '0 72px' }}
                  >
                    <TableCell className="whitespace-nowrap">
                      {rowIndex === 0 ||
                      item.createdAt.slice(0, 10) !== data?.data[rowIndex - 1]?.createdAt.slice(0, 10) ? (
                        <p className="mb-1 border-b pb-1 text-xs font-black text-primary">
                          {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'full' }).format(
                            new Date(item.createdAt),
                          )}
                        </p>
                      ) : null}
                      <div title={new Date(item.createdAt).toISOString()}>
                        <p className="text-sm">{formatRelativeDate(item.createdAt)}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(item.createdAt)}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-muted font-bold">
                          {metaString(item, 'actorAvatarUrl') ? (
                            <img
                              src={metaString(item, 'actorAvatarUrl')}
                              alt={item.actorName || item.actorPhone || 'کاربر'}
                              className="size-full object-cover"
                            />
                          ) : (
                            (item.actorName || item.actorPhone || '?').slice(0, 1)
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {item.actorName || item.actorPhone || 'کاربر ناشناس'}
                          </p>
                          {item.actorName && item.actorPhone ? (
                            <p className="text-xs text-muted-foreground">{item.actorPhone}</p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={actionBadgeClass(actionMeta[item.action].color)}>
                        {actionMeta[item.action].label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={`${actionBadgeClass(severityMeta[item.severity].color)} ${item.suspicious ? 'ring-1 ring-warning/50' : ''}`}
                      >
                        {severityMeta[item.severity].label}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {metaString(item, 'imageUrl') ? (
                          <img
                            src={metaString(item, 'imageUrl')}
                            alt={item.entityLabel || entityLabel(item.entity)}
                            className="size-10 shrink-0 rounded-md border object-cover"
                          />
                        ) : null}
                        <div className="min-w-0">
                          <p className="text-sm">{entityLabel(item.entity)}</p>
                          <p className="max-w-56 truncate text-xs text-muted-foreground">
                            {item.entity === 'variant'
                              ? metaString(item, 'productTitle') || item.entityLabel || item.entityId
                              : item.entityLabel || item.entityId || '—'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-80">
                      <p className="truncate text-sm">
                        {item.summary ||
                          (item.changes?.length
                            ? `تغییر در ${item.changes
                                .slice(0, 4)
                                .map((change) => humanFieldLabel(change.field))
                                .join('، ')}${item.changes.length > 4 ? ' و موارد دیگر' : ''}`
                            : '—')}
                      </p>
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={`مشاهده جزئیات فعالیت ${item.id}`}
                        title="مشاهده جزئیات"
                        onClick={() => setSelected(item)}
                      >
                        <Eye aria-hidden="true" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!isLoading && (data?.data?.length ?? 0) === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                      فعالیتی یافت نشد.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        )}
        {data && data.pagination.totalPages > 1 ? (
          <div className="border-t p-4">
            <PaginationControls
              page={page}
              totalPages={data.pagination.totalPages}
              onPageChange={setPage}
            />
          </div>
        ) : null}
      </Card>

      <DetailDialog item={selected} onClose={() => setSelected(null)} />
    </main>
  );
}
