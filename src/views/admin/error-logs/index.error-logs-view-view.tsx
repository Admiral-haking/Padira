'use client';

import { useId } from 'react';
import {
  BookmarkPlus,
  LoaderCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';

import AppPagination from '@/components/search/pagination';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { categoryLabels, numberFormatter } from './error-logs-helpers';
import { ErrorLogDetailDialog } from './ErrorLogDetailDialog';
import { ErrorLogsOverview } from './error-logs-overview';
import { ErrorLogsHeader } from './ErrorLogsHeader';
import { ErrorLogTableRow } from './ErrorLogTableRow';

import type { useErrorLogsViewController } from './index.error-logs-view-controller';

type Model = ReturnType<typeof useErrorLogsViewController>;

function FilterInput({
  label,
  value,
  onChange,
  type = 'text',
  dir,
  ariaLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'date';
  dir?: 'ltr' | 'rtl';
  ariaLabel?: string;
}) {
  const inputId = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={inputId}>{label}</Label>
      <Input
        id={inputId}
        type={type}
        value={value}
        dir={dir}
        aria-label={ariaLabel}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  const selectId = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={selectId}>{label}</Label>
      <select
        id={selectId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="flex h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function renderErrorLogsView(model: Model) {
  const {
    page,
    setPage,
    q,
    setQ,
    level,
    setLevel,
    category,
    setCategory,
    resolved,
    setResolved,
    source,
    setSource,
    userId,
    setUserId,
    requestId,
    setRequestId,
    fingerprint,
    setFingerprint,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    setDatePreset,
    datePreset,
    resetFilters,
    selected,
    setSelected,
    selectedIds,
    setSelectedIds,
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    exportUrl,
    markResolved,
    cleanupResolved,
    shareFilters,
    savedPresets,
    saveCurrentPreset,
    loadPreset,
    deletePreset,
    markSelectedResolved,
    retryLog,
    liveTail,
    setLiveTail,
    grouped,
    setGrouped,
  } = model;

  const pageItems = data?.data ?? [];
  const allOnPageSelected =
    pageItems.length > 0 && pageItems.every((item) => selectedIds.includes(item.id));
  const someOnPageSelected =
    pageItems.some((item) => selectedIds.includes(item.id)) && !allOnPageSelected;

  return (
    <main
      dir="rtl"
      className="mx-auto max-w-screen-2xl space-y-5 px-4 py-6 sm:px-6 sm:py-8"
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        const isTyping =
          target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
        if (event.key === '/' && !isTyping) {
          event.preventDefault();
          event.currentTarget
            .querySelector<HTMLInputElement>('input[aria-label="جست‌وجوی لاگ‌ها"]')
            ?.focus();
        }
        if (event.key === 'Escape' && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }}
    >
      <ErrorLogsHeader
        exportUrl={exportUrl}
        onRefresh={() => void mutate()}
        onShare={shareFilters}
        onCleanup={cleanupResolved}
      />

      {error ? (
        <Alert className="border-destructive/40 bg-destructive/5 text-destructive">
          <AlertTitle>دریافت لاگ‌ها انجام نشد</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : 'خطا در دریافت لاگ‌ها'}
          </AlertDescription>
        </Alert>
      ) : null}
      {(isLoading || isValidating) && (
        <div
          role="progressbar"
          aria-label="در حال به‌روزرسانی لاگ‌ها"
          className="h-1 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
        </div>
      )}

      <ErrorLogsOverview
        data={data}
        onSourceSelect={(value) => {
          setPage(1);
          setSource(value);
        }}
        onFingerprintSelect={(value) => {
          setPage(1);
          setFingerprint(value);
        }}
      />

      <Card className="sticky top-2 z-20 shadow-md">
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-base">فیلترهای لاگ</CardTitle>
            <Badge variant="outline">
              {numberFormatter.format(data?.pagination.total ?? 0)} لاگ
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
            <FilterInput
              label="جست‌وجو در پیام، منبع، مسیر"
              value={q}
              ariaLabel="جست‌وجوی لاگ‌ها"
              onChange={(value) => {
                setPage(1);
                setQ(value);
              }}
            />
            <FilterSelect
              label="بازهٔ زمانی"
              value={datePreset}
              onChange={(value) => {
                setPage(1);
                setDatePreset(value);
              }}
              options={[
                { value: 'all', label: 'همهٔ زمان‌ها' },
                { value: 'today', label: 'امروز' },
                { value: 'yesterday', label: 'دیروز' },
                { value: '7d', label: '۷ روز اخیر' },
                { value: '30d', label: '۳۰ روز اخیر' },
                { value: 'custom', label: 'بازهٔ دلخواه' },
              ]}
            />
            <FilterInput
              label="منبع"
              value={source}
              onChange={(value) => {
                setPage(1);
                setSource(value);
              }}
              dir="ltr"
            />
            <FilterInput
              label="شناسهٔ درخواست"
              value={requestId}
              onChange={(value) => {
                setPage(1);
                setRequestId(value);
              }}
              dir="ltr"
            />
            <FilterInput
              label="شناسهٔ کاربر"
              value={userId}
              onChange={(value) => {
                setPage(1);
                setUserId(value);
              }}
              dir="ltr"
            />
            <FilterSelect
              label="سطح"
              value={level}
              onChange={(value) => {
                setPage(1);
                setLevel(value);
              }}
              options={[
                { value: '', label: 'همه' },
                { value: 'error', label: 'خطا' },
                { value: 'warning', label: 'هشدار' },
                { value: 'info', label: 'اطلاع' },
                { value: 'success', label: 'موفق' },
                { value: 'debug', label: 'تشخیصی' },
              ]}
            />
            <FilterSelect
              label="دسته"
              value={category}
              onChange={(value) => {
                setPage(1);
                setCategory(value);
              }}
              options={[
                { value: '', label: 'همه' },
                ...Object.entries(categoryLabels).map(([value, label]) => ({ value, label })),
              ]}
            />
            <FilterSelect
              label="وضعیت"
              value={resolved}
              onChange={(value) => {
                setPage(1);
                setResolved(value);
              }}
              options={[
                { value: '', label: 'همه' },
                { value: 'false', label: 'باز' },
                { value: 'true', label: 'حل‌شده' },
              ]}
            />
            <FilterInput
              label="از تاریخ"
              type="date"
              value={fromDate}
              onChange={(value) => {
                setPage(1);
                setDatePreset('custom');
                setFromDate(value);
              }}
            />
            <FilterInput
              label="تا تاریخ"
              type="date"
              value={toDate}
              onChange={(value) => {
                setPage(1);
                setDatePreset('custom');
                setToDate(value);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
              <span className="text-sm font-medium">گروه‌بندی لاگ‌های همسان</span>
              <Switch
                checked={grouped}
                onChange={(event) => {
                  setGrouped(event.target.checked);
                  setPage(1);
                }}
                aria-label="گروه‌بندی لاگ‌های همسان"
              />
            </div>
            <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
              <span className="text-sm font-medium">نمای زنده</span>
              <Switch
                checked={liveTail}
                onChange={(event) => setLiveTail(event.target.checked)}
                aria-label="به‌روزرسانی زندهٔ لاگ‌ها"
              />
            </div>
            <Button type="button" variant="outline" onClick={resetFilters}>
              <RotateCcw aria-hidden="true" />
              پاک‌کردن فیلترها
            </Button>
          </div>

          <div className="flex flex-col gap-3 border-t pt-4 lg:flex-row lg:items-start">
            <Button type="button" variant="secondary" className="shrink-0" onClick={saveCurrentPreset}>
              <BookmarkPlus aria-hidden="true" />
              ذخیرهٔ فیلتر فعلی
            </Button>
            {savedPresets.length ? (
              <div className="grid max-h-32 flex-1 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                {savedPresets.map((preset) => (
                  <div key={preset.name} className="flex min-w-0 items-center gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-w-0 flex-1 justify-start truncate"
                      onClick={() => loadPreset(preset.query)}
                    >
                      {preset.name}
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label={'حذف فیلتر ذخیره‌شده ' + preset.name}
                      title="حذف فیلتر"
                      onClick={() => deletePreset(preset.name)}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="self-center text-xs text-muted-foreground">فیلتر ذخیره‌شده‌ای ندارید.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {selectedIds.length > 0 ? (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="flex flex-wrap items-center gap-2 p-3">
            <p className="me-auto text-sm font-bold">
              {numberFormatter.format(selectedIds.length)} لاگ انتخاب شده
            </p>
            <Button type="button" size="sm" onClick={() => void markSelectedResolved()}>
              حل‌کردن انتخاب‌شده‌ها
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setSelectedIds([])}>
              لغو انتخاب
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">رخدادهای ثبت‌شده</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table className="min-w-[1050px]">
              <TableHeader className="sticky top-0 z-10 bg-card">
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allOnPageSelected}
                      indeterminate={someOnPageSelected}
                      onChange={(event) => {
                        const pageIds = pageItems.map((item) => item.id);
                        setSelectedIds((current) =>
                          event.target.checked
                            ? Array.from(new Set([...current, ...pageIds]))
                            : current.filter((id) => !pageIds.includes(id)),
                        );
                      }}
                      aria-label="انتخاب همهٔ لاگ‌های این صفحه"
                    />
                  </TableHead>
                  <TableHead>سطح</TableHead>
                  <TableHead>پیام</TableHead>
                  <TableHead>منبع</TableHead>
                  <TableHead>عامل</TableHead>
                  <TableHead>دسته</TableHead>
                  <TableHead>زمان</TableHead>
                  <TableHead>وضعیت</TableHead>
                  <TableHead className="text-end">عملیات</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((item, rowIndex) => (
                  <ErrorLogTableRow
                    key={item.id}
                    item={item}
                    rowIndex={rowIndex}
                    previousCreatedAt={pageItems[rowIndex - 1]?.createdAt}
                    selected={selectedIds.includes(item.id)}
                    onToggleSelected={(checked) =>
                      setSelectedIds((current) =>
                        checked
                          ? Array.from(new Set([...current, item.id]))
                          : current.filter((id) => id !== item.id),
                      )
                    }
                    onSelect={() => setSelected(item)}
                    onResolve={() => void markResolved(item)}
                  />
                ))}
                {isLoading && pageItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center">
                      <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                        در حال دریافت لاگ‌ها...
                      </span>
                    </TableCell>
                  </TableRow>
                ) : null}
                {!isLoading && data?.data.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-12 text-center">
                      <div className="mx-auto flex max-w-md flex-col items-center gap-3">
                        <p className="text-sm text-muted-foreground">
                          {data.stats.total === 0
                            ? 'کالکشن لاگ خطا فعلاً خالی است و هنوز خطایی ثبت نشده.'
                            : 'لاگی برای فیلتر فعلی پیدا نشد.'}
                        </p>
                        {data.stats.total > 0 && resolved === 'false' ? (
                          <Button type="button" size="sm" variant="outline" onClick={() => setResolved('')}>
                            نمایش همه وضعیت‌ها
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
          {(data?.pagination.totalPages ?? 1) > 1 ? (
            <div className="flex justify-center pt-5">
              <AppPagination
                page={page}
                pages={data?.pagination.totalPages ?? 1}
                onChange={(nextPage) => setPage(nextPage)}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ErrorLogDetailDialog item={selected} onClose={() => setSelected(null)} onRetry={retryLog} />
    </main>
  );
}
