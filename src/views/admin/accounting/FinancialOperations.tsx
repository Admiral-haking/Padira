'use client';

import { useCallback, type ReactNode } from 'react';
import { Download, Plus, RotateCcw } from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

import { money } from './financial-operations-utils';
import { FinancialExportActions } from './components/FinancialExportActions';
import { FinancialStatementOverview } from './components/FinancialStatementOverview';
import { FinancialTabs } from './components/FinancialTabs';
import FinancialField from './components/FinancialField';
import { useFinancialOperations } from './useFinancialOperations';
import type { FinancialData } from './financial-operations-types';
import { DonutChart, FloatingTrendChart } from './components/FinancialCharts';

const compactTableClass = '[&_th]:h-10 [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-2';

export default function FinancialOperations({ from, to }: { from?: string; to?: string }) {
  const model = useFinancialOperations({ from, to });
  const { tab, setTab, data, error, form, setForm } = model;
  const field = useCallback(
    (name: string, label: string, type = 'text') => (
      <FinancialField form={form} setForm={setForm} name={name} label={label} type={type} />
    ),
    [form, setForm],
  );
  const viewModel = { ...model, field };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="space-y-1">
          <CardTitle>عملیات و دفاتر مالی</CardTitle>
          <CardDescription>ثبت و پیگیری اسناد، هزینه‌ها، تسویه‌ها و حساب‌های نقدی</CardDescription>
        </div>
        <FinancialExportActions from={from} to={to} />
      </CardHeader>
      <FinancialTabs value={tab} onChange={setTab} />
      <CardContent className="space-y-4">
        {error ? (
          <Alert className="border-destructive/40 text-destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {!data ? <p className="text-sm text-muted-foreground">در حال دریافت اطلاعات مالی...</p> : null}

        {data && tab === 'statements' ? (
          <FinancialStatements model={{ ...viewModel, data }} />
        ) : null}
        {data && tab === 'journal' ? <FinancialJournal model={{ ...viewModel, data }} /> : null}
        {data && tab === 'expense' ? <FinancialExpenses model={{ ...viewModel, data }} /> : null}
        {data && tab === 'settlement' ? (
          <FinancialSettlements model={{ ...viewModel, data }} />
        ) : null}
        {data && tab === 'cash' ? <FinancialCashAccounts model={{ ...viewModel, data }} /> : null}
        {data && tab === 'period' ? <FinancialPeriods model={{ ...viewModel, data }} /> : null}
      </CardContent>
    </Card>
  );
}

type FinancialModel = ReturnType<typeof useFinancialOperations> & {
  data: FinancialData;
  field: (name: string, label: string, type?: string) => ReactNode;
};

function FinancialStatements({ model }: { model: FinancialModel }) {
  const { data } = model;
  return (
    <div className="space-y-4">
      <FinancialStatementOverview data={data} />
      <FinancialStatementCharts model={model} />
      {(data.issues?.length ?? 0) > 0 ? <FinancialIssues model={model} /> : null}
      <Table className={compactTableClass}>
        <TableHeader>
          <TableRow>
            <TableHead>کد</TableHead>
            <TableHead>حساب</TableHead>
            <TableHead>بدهکار</TableHead>
            <TableHead>بستانکار</TableHead>
            <TableHead>مانده</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.trialBalance.map((row) => (
            <TableRow key={row.code}>
              <TableCell>{row.code}</TableCell>
              <TableCell>{row.name}</TableCell>
              <TableCell>{money(row.debit)}</TableCell>
              <TableCell>{money(row.credit)}</TableCell>
              <TableCell>{money(row.balance)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FinancialJournal({ model }: { model: FinancialModel }) {
  const { data, busy, form, setForm, submit, field } = model;
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1.5fr_1.5fr_auto] xl:items-end">
        {field('accountCode', 'کد سرفصل')}
        {field('accountName', 'نام سرفصل')}
        <FinancialSelectField
          label="ماهیت"
          value={form.accountType ?? 'asset'}
          options={[
            ['asset', 'دارایی'],
            ['liability', 'بدهی'],
            ['equity', 'حقوق مالکانه'],
            ['revenue', 'درآمد'],
            ['expense', 'هزینه'],
          ]}
          onChange={(value) => setForm((current) => ({ ...current, accountType: value }))}
        />
        <Button
          disabled={busy}
          variant="outline"
          onClick={() =>
            void submit({
              action: 'account',
              code: form.accountCode,
              name: form.accountName,
              type: form.accountType ?? 'asset',
            })
          }
        >
          افزودن سرفصل
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6 xl:items-end">
        {field('date', 'تاریخ', 'date')}
        {field('description', 'شرح سند')}
        {field('debitCode', 'کد بدهکار')}
        {field('creditCode', 'کد بستانکار')}
        {field('amount', 'مبلغ', 'number')}
        <Button
          disabled={busy}
          onClick={() =>
            void submit({
              action: 'journal',
              date: form.date,
              description: form.description,
              lines: [
                { accountCode: form.debitCode, debit: Number(form.amount) },
                { accountCode: form.creditCode, credit: Number(form.amount) },
              ],
            })
          }
        >
          <Plus className="size-4" />
          ثبت سند
        </Button>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full sm:max-w-sm">{field('statementAccountCode', 'کد حساب برای گردش')}</div>
        <Button asChild variant="outline">
          <a
            href={`/api/admin/accounting/operations?format=account-statement-csv&accountCode=${encodeURIComponent(
              form.statementAccountCode ?? '',
            )}`}
          >
            <Download className="size-4" />
            CSV گردش حساب
          </a>
        </Button>
      </div>
      <Table className={compactTableClass}>
        <TableHeader>
          <TableRow>
            <TableHead>شماره</TableHead>
            <TableHead>تاریخ</TableHead>
            <TableHead>شرح</TableHead>
            <TableHead>وضعیت</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.journals.map((item) => (
            <TableRow key={item._id}>
              <TableCell>{item.number}</TableCell>
              <TableCell>{new Date(item.date).toLocaleDateString('fa-IR-u-ca-persian')}</TableCell>
              <TableCell>{item.description}</TableCell>
              <TableCell>
                <Badge variant="outline">{item.status}</Badge>
              </TableCell>
              <TableCell>
                <Button
                  disabled={item.status !== 'posted' || busy}
                  size="sm"
                  variant="outline"
                  onClick={() => void submit({ action: 'reverse-journal', id: item._id })}
                >
                  <RotateCcw className="size-4" />
                  اصلاح
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FinancialExpenses({ model }: { model: FinancialModel }) {
  const { data, busy, form, submit, field } = model;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6 xl:items-end">
        {field('title', 'عنوان')}
        {field('category', 'دسته')}
        {field('amount', 'مبلغ', 'number')}
        {field('date', 'تاریخ', 'date')}
        {field('reference', 'مرجع')}
        <Button
          disabled={busy}
          onClick={() => void submit({ action: 'expense', ...form, amount: Number(form.amount) })}
        >
          ثبت و صدور سند
        </Button>
      </div>
      <Table className={compactTableClass}>
        <TableHeader>
          <TableRow>
            <TableHead>تاریخ</TableHead>
            <TableHead>عنوان</TableHead>
            <TableHead>دسته</TableHead>
            <TableHead>مبلغ</TableHead>
            <TableHead>وضعیت</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.expenses.map((item) => (
            <TableRow key={item._id}>
              <TableCell>{new Date(item.date).toLocaleDateString('fa-IR-u-ca-persian')}</TableCell>
              <TableCell>{item.title}</TableCell>
              <TableCell>{item.category}</TableCell>
              <TableCell>{money(item.amount)}</TableCell>
              <TableCell>{item.status}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FinancialSettlements({ model }: { model: FinancialModel }) {
  const { data, busy, form, settlementLines, submit, readSettlementCsv, field } = model;
  return (
    <div className="space-y-4">
      <Alert className="border-blue-300 bg-blue-50 text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
        <AlertDescription>
          اطلاعات تسویه را ثبت کنید یا فایل CSV را برای تطبیق ردیف‌ها بارگذاری کنید.
        </AlertDescription>
      </Alert>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7 xl:items-end">
        {field('provider', 'ارائه‌دهنده')}
        {field('reference', 'شماره تسویه')}
        {field('grossAmount', 'ناخالص', 'number')}
        {field('feeAmount', 'کارمزد', 'number')}
        {field('taxAmount', 'مالیات', 'number')}
        {field('settledAt', 'تاریخ', 'date')}
        <Button asChild variant="outline">
          <label className="cursor-pointer">
            بارگذاری CSV
            <input
              className="sr-only"
              type="file"
              accept=".csv,text/csv"
              onChange={(event) => void readSettlementCsv(event.target.files?.[0])}
            />
          </label>
        </Button>
        <Button
          className="sm:col-span-2 xl:col-span-1"
          disabled={busy}
          onClick={() =>
            void submit({
              action: 'settlement',
              ...form,
              periodFrom: form.settledAt,
              periodTo: form.settledAt,
              grossAmount: Number(form.grossAmount),
              feeAmount: Number(form.feeAmount || 0),
              taxAmount: Number(form.taxAmount || 0),
              lines: settlementLines,
            })
          }
        >
          ثبت تسویه
        </Button>
      </div>
      {settlementLines.length ? (
        <Badge variant="secondary">{settlementLines.length} ردیف برای تطبیق</Badge>
      ) : null}
      <Table className={compactTableClass}>
        <TableHeader>
          <TableRow>
            <TableHead>ارائه‌دهنده</TableHead>
            <TableHead>مرجع</TableHead>
            <TableHead>خالص</TableHead>
            <TableHead>وضعیت</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.settlements.map((item) => (
            <TableRow key={item._id}>
              <TableCell>{item.provider}</TableCell>
              <TableCell>{item.reference}</TableCell>
              <TableCell>{money(item.netAmount)}</TableCell>
              <TableCell>{item.status}</TableCell>
              <TableCell>
                <Button
                  disabled={item.status === 'posted' || busy}
                  variant="outline"
                  size="sm"
                  onClick={() => void submit({ action: 'post-settlement', id: item._id })}
                >
                  صدور سند
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function FinancialCashAccounts({ model }: { model: FinancialModel }) {
  const { data, busy, form, setForm, submit, field } = model;
  const assetAccounts = data.accounts.filter((item) => item.type === 'asset');
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 xl:items-end">
        {field('name', 'نام حساب')}
        <FinancialSelectField
          label="نوع"
          value={form.kind ?? 'bank'}
          options={[
            ['bank', 'بانک'],
            ['cash', 'صندوق'],
            ['gateway', 'درگاه'],
          ]}
          onChange={(value) => setForm((current) => ({ ...current, kind: value }))}
        />
        <FinancialSelectField
          label="سرفصل"
          value={form.accountId ?? ''}
          emptyLabel="انتخاب سرفصل"
          options={assetAccounts.map((item) => [item._id, `${item.code} - ${item.name}`] as const)}
          onChange={(value) => setForm((current) => ({ ...current, accountId: value }))}
        />
        {field('iban', 'شبا')}
        <Button disabled={busy} onClick={() => void submit({ action: 'cash-account', ...form })}>
          افزودن
        </Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {data.cashAccounts.map((item) => (
          <Badge key={item._id} variant="outline">
            {item.name} - {item.kind}
          </Badge>
        ))}
      </div>
    </div>
  );
}

function FinancialPeriods({ model }: { model: FinancialModel }) {
  const { data, busy, form, submit, field } = model;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
        {field('name', 'نام دوره')}
        {field('startsAt', 'شروع', 'date')}
        {field('endsAt', 'پایان', 'date')}
        <Button disabled={busy} onClick={() => void submit({ action: 'period', ...form })}>
          ایجاد دوره
        </Button>
      </div>
      <div className="space-y-2">
        {data.periods.map((item) => (
          <div
            key={item._id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
          >
            <div className="flex items-center gap-2">
              <span className="font-medium">{item.name}</span>
              <Badge variant={item.status === 'closed' ? 'secondary' : 'outline'}>
                {item.status}
              </Badge>
            </div>
            <Button
              disabled={item.status === 'closed' || busy}
              size="sm"
              variant="outline"
              onClick={() => void submit({ action: 'close-period', id: item._id })}
            >
              بستن دوره
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

function FinancialIssues({ model }: { model: FinancialModel }) {
  const { data, busy, submit } = model;
  return (
    <Card>
      <CardHeader>
        <CardTitle>هشدارهای قابل پیگیری</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {data.issues.slice(0, 8).map((issue) => (
          <div
            key={issue._id}
            className="flex flex-col justify-between gap-3 rounded-lg border p-3 sm:flex-row sm:items-center"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{issue.type}</span>
                <Badge variant="outline">{issue.severity}</Badge>
                <Badge variant="secondary">{issue.status}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{issue.message ?? issue.entityId}</p>
              {issue.note ? (
                <p className="text-xs text-muted-foreground">یادداشت: {issue.note}</p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void submit({ action: 'accounting-issue', id: issue._id, status: 'reviewing' })
                }
              >
                بررسی
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void submit({ action: 'accounting-issue', id: issue._id, status: 'resolved' })
                }
              >
                حل شد
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  void submit({ action: 'accounting-issue', id: issue._id, status: 'ignored' })
                }
              >
                نادیده
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function FinancialStatementCharts({ model }: { model: FinancialModel }) {
  const { data, statementSlices, settlementSlices } = model;
  return (
    <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
      <Card>
        <CardHeader>
          <CardTitle>روند زنده سود و هزینه</CardTitle>
          <CardDescription>آخرین ۱۲ نقطه ثبت‌شده در دفتر روزنامه</CardDescription>
        </CardHeader>
        <CardContent>
          <FloatingTrendChart rows={data.trends.slice(-12)} />
        </CardContent>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>ترکیب مانده حساب‌ها</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart slices={statementSlices} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>وضعیت تسویه‌ها</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <DonutChart slices={settlementSlices} />
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                ناخالص: {money(data.settlementSummary?.grossAmount ?? 0)}
              </Badge>
              <Badge variant="outline">
                خالص: {money(data.settlementSummary?.netAmount ?? 0)}
              </Badge>
              <Badge variant="outline">
                کسورات:{' '}
                {money(
                  (data.settlementSummary?.feeAmount ?? 0) +
                    (data.settlementSummary?.taxAmount ?? 0) +
                    (data.settlementSummary?.otherDeduction ?? 0),
                )}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function FinancialSelectField({
  label,
  value,
  options,
  onChange,
  emptyLabel,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  onChange: (value: string) => void;
  emptyLabel?: string;
}) {
  const sentinel = '__none__';
  const selectedLabel = options.find(([optionValue]) => optionValue === value)?.[1];
  const id = `financial-select-${label.replace(/\s+/g, '-')}`;
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select
        className="w-full"
        value={value || sentinel}
        onValueChange={(next) => onChange(next === sentinel ? '' : next)}
      >
        <SelectTrigger id={id}>
          <SelectValue>{selectedLabel ?? emptyLabel ?? label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {emptyLabel ? <SelectItem value={sentinel}>{emptyLabel}</SelectItem> : null}
          {options.map(([optionValue, optionLabel]) => (
            <SelectItem key={optionValue} value={optionValue}>
              {optionLabel}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
