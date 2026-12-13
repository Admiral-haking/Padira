'use client';

import { useCallback } from 'react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import Splash from '@/components/splash';
import JalaliDateField from '@/components/jalali-date-field';
import { formatJalali } from '@/lib/jalali';
import FinancialOperations from './FinancialOperations';
import { BarRow, KpiTile } from './components/AccountingPrimitives';
import AccountingInvoiceRows from './components/AccountingInvoiceRows';
import {
  CHANNELS,
  type Summary,
} from './accounting-types';
import { isoDay, useAccounting } from './useAccounting';

const money = (value: number) => new Intl.NumberFormat('fa-IR').format(Math.round(value || 0));
const count = (value: number) => new Intl.NumberFormat('fa-IR').format(value || 0);
const compactTableClass = '[&_th]:h-10 [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-2';
const invoiceStatusOptions = [
  ['all', 'همه وضعیت‌ها'],
  ['paid', 'پرداخت‌شده'],
  ['pending', 'در انتظار'],
  ['refunded', 'بازپرداخت'],
  ['canceled', 'لغو'],
] as const;
const invoiceSortOptions = [
  ['financial_desc', 'جدیدترین'],
  ['financial_asc', 'قدیمی‌ترین'],
  ['amount_desc', 'بیشترین مبلغ'],
  ['amount_asc', 'کمترین مبلغ'],
] as const;

export default function AccountingView() {
  const model = useAccounting();
  const { loading, error, summary } = model;
  return (
    <div className="space-y-4">
      <AccountingFilters model={model} />

      {error ? <Alert className="border-destructive/40 text-destructive">{error}</Alert> : null}
      {loading ? <Splash /> : null}

      {!loading && summary ? (
        <>
          <AccountingTotals model={{ ...model, summary }} />
          <AccountingInsights model={{ ...model, summary }} />
          <AccountingChannels model={{ ...model, summary }} />

          <div className="grid gap-4 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <AccountingBranches model={{ ...model, summary }} />
            </div>
            <div className="lg:col-span-5">
              <AccountingGateways model={{ ...model, summary }} />
            </div>
          </div>

          <AccountingProducts model={{ ...model, summary }} />
          <AccountingInvoices model={{ ...model, summary }} />
        </>
      ) : null}
      <FinancialOperations from={model.from} to={model.to} />
    </div>
  );
}

type AccountingModel = ReturnType<typeof useAccounting>;
type LoadedAccountingModel = AccountingModel & { summary: Summary };

function AccountingFilters({ model }: { model: AccountingModel }) {
  const { from, setFrom, to, setTo, channels, setChannels, setInvoicePage, load } = model;
  return (
    <Card>
      <CardHeader>
        <CardTitle>حسابداری و درآمد</CardTitle>
        <CardDescription>
          همه ارقام به تومان هستند؛ سایت بر مبنای تاریخ پرداخت/بازپرداخت و کانال‌های بیرونی بر مبنای
          تاریخ ثبت داده محاسبه می‌شوند.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {[
            ['امروز', 0],
            ['۷ روز اخیر', -6],
            ['۳۰ روز اخیر', -30],
            ['۹۰ روز اخیر', -90],
          ].map(([label, offset]) => (
            <Button
              key={label}
              size="sm"
              variant="outline"
              onClick={() => {
                setInvoicePage(0);
                setFrom(isoDay(Number(offset)));
                setTo(isoDay(1));
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="flex flex-col gap-3 xl:flex-row xl:items-end">
          <JalaliDateField
            label="از تاریخ"
            value={from}
            onChange={(value) => {
              setInvoicePage(0);
              setFrom(value);
            }}
            size="small"
          />
          <JalaliDateField
            label="تا تاریخ"
            value={to}
            onChange={(value) => {
              setInvoicePage(0);
              setTo(value);
            }}
            size="small"
            helperText="بازه تا ابتدای این روز است"
          />
          <div className="flex flex-wrap gap-2">
            {CHANNELS.map((channel) => {
              const selected = channels.includes(channel.key);
              return (
                <Button
                  key={channel.key}
                  size="sm"
                  variant={selected ? 'default' : 'outline'}
                  aria-pressed={selected}
                  onClick={() => {
                    setInvoicePage(0);
                    setChannels((current) =>
                      current.includes(channel.key)
                        ? current.filter((key) => key !== channel.key)
                        : [...current, channel.key],
                    );
                  }}
                >
                  {channel.label}
                </Button>
              );
            })}
          </div>
          <Button className="shrink-0" onClick={() => void load()}>
            بروزرسانی
          </Button>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          بازهٔ فعلی: {formatJalali(from)} تا {formatJalali(to)} · بدون انتخاب کانال، همه کانال‌ها
          محاسبه می‌شوند.
        </p>
      </CardContent>
    </Card>
  );
}

function AccountingTotals({ model }: { model: LoadedAccountingModel }) {
  const { summary } = model;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <KpiTile label="درآمد ناخالص" value={money(summary.totals.revenue)} hint="تومان" />
      <KpiTile
        label="فروش خالص"
        value={money(summary.totals.netSales)}
        hint="فروش قطعی پس از کسر برگشتی؛ نه سود خالص"
      />
      <KpiTile
        label="تعداد سفارش"
        value={count(summary.totals.orderCount)}
        hint={`${count(summary.totals.itemCount)} قلم کالا`}
      />
      <KpiTile
        label="برگشت از فروش"
        value={money(summary.totals.returnedRevenue)}
        hint={`${count(summary.totals.returnedCount)} مورد`}
      />
    </div>
  );
}

function AccountingInsights({ model }: { model: LoadedAccountingModel }) {
  const { summary } = model;
  const recognized = Math.max(summary.totals.revenue, 1);
  const returnRate = (summary.totals.returnedRevenue / recognized) * 100;
  const avgOrder = summary.totals.orderCount
    ? summary.totals.netSales / summary.totals.orderCount
    : 0;
  const unsettled = summary.gateways.reduce((sum, gateway) => sum + gateway.unsettledAmount, 0);
  const max = Math.max(1, ...summary.channels.map((channel) => channel.revenue));
  return (
    <div className="grid gap-3 lg:grid-cols-12">
      <div className="lg:col-span-6">
        <Card className="h-full">
          <CardHeader>
            <CardTitle>ترکیب فروش و کیفیت درآمد</CardTitle>
            <CardDescription>سهم هر کانال از فروش قطعی در بازهٔ انتخابی</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {summary.channels.map((channel) => (
              <BarRow
                key={channel.channel}
                label={channel.label}
                value={channel.revenue}
                max={max}
                caption={`${money(channel.revenue)} تومان — ${((channel.revenue / recognized) * 100).toFixed(1)}٪`}
              />
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:col-span-6">
        <KpiTile label="میانگین ارزش سفارش" value={money(avgOrder)} hint="تومان از فروش خالص" />
        <KpiTile
          label="نرخ برگشت"
          value={`${returnRate.toFixed(1)}٪`}
          hint={`${money(summary.totals.returnedRevenue)} تومان برگشتی`}
        />
      </div>
      {unsettled > 0 ? (
        <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100 lg:col-span-12">
          {money(unsettled)} تومان از وصول درگاه‌ها هنوز تسویه‌نشده است؛ جزئیات در جدول وصول قابل
          پیگیری است.
        </Alert>
      ) : null}
    </div>
  );
}

function AccountingChannels({ model }: { model: LoadedAccountingModel }) {
  const { summary, maxChannelRevenue } = model;
  return (
    <Card>
      <CardHeader>
        <CardTitle>درآمد به تفکیک کانال فروش</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-4">
          {summary.channels.map((channel) => (
            <BarRow
              key={channel.channel}
              label={channel.label}
              value={channel.revenue}
              max={maxChannelRevenue}
              caption={`${money(channel.revenue)} تومان — ${count(channel.orderCount)} سفارش`}
            />
          ))}
        </div>
        <Table className={compactTableClass}>
          <TableHeader>
            <TableRow>
              <TableHead>کانال</TableHead>
              <TableHead>سفارش</TableHead>
              <TableHead>اقلام</TableHead>
              <TableHead>درآمد</TableHead>
              <TableHead>برگشت</TableHead>
              <TableHead>وضعیت‌ها</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.channels.map((channel) => (
              <TableRow key={channel.channel}>
                <TableCell>{channel.label}</TableCell>
                <TableCell>{count(channel.orderCount)}</TableCell>
                <TableCell>{count(channel.itemCount)}</TableCell>
                <TableCell>{money(channel.revenue)}</TableCell>
                <TableCell>{money(channel.returnedRevenue)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(channel.statusBreakdown).map(([status, value]) => (
                      <Badge key={status} variant="outline">
                        {status}: {count(value)}
                      </Badge>
                    ))}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function AccountingBranches({ model }: { model: LoadedAccountingModel }) {
  const { summary } = model;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>تفکیک دقیق شعبه و غرفه</CardTitle>
        <CardDescription>
          هر شعبهٔ سایت و شناسهٔ کانال‌های بیرونی جداگانه محاسبه می‌شود.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table className={compactTableClass}>
          <TableHeader>
            <TableRow>
              <TableHead>کانال</TableHead>
              <TableHead>شعبه/غرفه</TableHead>
              <TableHead>سفارش</TableHead>
              <TableHead>اقلام</TableHead>
              <TableHead>درآمد</TableHead>
              <TableHead>برگشت</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(summary.branches ?? []).map((branch) => (
              <TableRow key={`${branch.channel}:${branch.branchId}`}>
                <TableCell>{branch.label}</TableCell>
                <TableCell>{branch.branchLabel}</TableCell>
                <TableCell>{count(branch.orderCount)}</TableCell>
                <TableCell>{count(branch.itemCount)}</TableCell>
                <TableCell>{money(branch.revenue)}</TableCell>
                <TableCell>{money(branch.returnedRevenue)}</TableCell>
              </TableRow>
            ))}
            {(summary.branches ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  داده‌ای برای تفکیک شعبه در این بازه نیست.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function AccountingGateways({ model }: { model: LoadedAccountingModel }) {
  const { summary } = model;
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>وصول درگاه‌های پرداخت</CardTitle>
        <CardDescription>
          برای هر فاکتور فقط آخرین تراکنش موفق لحاظ و با مبلغ فاکتور مغایرت‌گیری می‌شود.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table className={compactTableClass}>
          <TableHeader>
            <TableRow>
              <TableHead>درگاه</TableHead>
              <TableHead>شعبه</TableHead>
              <TableHead>تراکنش</TableHead>
              <TableHead>وصول</TableHead>
              <TableHead>تسویه‌نشده</TableHead>
              <TableHead>مغایرت</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(summary.gateways ?? []).map((gateway) => (
              <TableRow key={`${gateway.branchId}:${gateway.gateway}`}>
                <TableCell>{gateway.label}</TableCell>
                <TableCell>{gateway.branchLabel}</TableCell>
                <TableCell>{count(gateway.transactionCount)}</TableCell>
                <TableCell>{money(gateway.amount)}</TableCell>
                <TableCell>{money(gateway.unsettledAmount)}</TableCell>
                <TableCell>{money(gateway.discrepancy)}</TableCell>
              </TableRow>
            ))}
            {(summary.gateways ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  تراکنش تاییدشده‌ای برای درگاه‌ها در این بازه نیست.
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function AccountingProducts({ model }: { model: LoadedAccountingModel }) {
  const { products, maxProductRevenue } = model;
  return (
    <Card>
      <CardHeader>
        <CardTitle>درآمد و تعداد فروش هر کالا</CardTitle>
        <CardDescription>
          تخفیف و هزینهٔ ارسال متناسب با مبلغ هر ردیف تخصیص یافته‌اند.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table className={compactTableClass}>
          <TableHeader>
            <TableRow>
              <TableHead>کالا</TableHead>
              <TableHead>تعداد فروش</TableHead>
              <TableHead>دفعات سفارش</TableHead>
              <TableHead>فروش تخصیص‌یافته</TableHead>
              <TableHead>بهای تمام‌شده</TableHead>
              <TableHead>سود ناخالص</TableHead>
              <TableHead>تفکیک کانال</TableHead>
              <TableHead className="min-w-40">سهم</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-muted-foreground">
                  در این بازه فروشی ثبت نشده است.
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => (
                <TableRow key={product.productId ?? product.title}>
                  <TableCell className="max-w-80">{product.title}</TableCell>
                  <TableCell>{count(product.quantity)}</TableCell>
                  <TableCell>{count(product.orderLines)}</TableCell>
                  <TableCell>{money(product.revenue)}</TableCell>
                  <TableCell>{money(product.cost)}</TableCell>
                  <TableCell>{money(product.grossProfit)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {CHANNELS.filter((channel) => product.byChannel[channel.key]).map(
                        (channel) => {
                          const detail = product.byChannel[channel.key]!;
                          return (
                            <Badge key={channel.key} variant="outline">
                              {channel.label}: {count(detail.quantity)} / {money(detail.revenue)}
                            </Badge>
                          );
                        },
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-emerald-600"
                        style={{ width: `${(product.revenue / maxProductRevenue) * 100}%` }}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function AccountingInvoices({ model }: { model: LoadedAccountingModel }) {
  const {
    invoices,
    invoicePage,
    setInvoicePage,
    invoiceSearch,
    setInvoiceSearch,
    invoiceStatus,
    setInvoiceStatus,
    invoiceSort,
    setInvoiceSort,
  } = model;
  return (
    <Card>
      <CardHeader>
        <CardTitle>فاکتورها</CardTitle>
        <CardDescription>
          {count(invoices.total)} فاکتور در این بازه — روی هر ردیف بزنید تا اقلامش باز شود.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4 grid gap-2 md:grid-cols-[minmax(12rem,1fr)_12rem_12rem_auto]">
          <Input
            aria-label="جستجوی فاکتور یا مشتری"
            placeholder="جستجوی فاکتور یا مشتری"
            value={invoiceSearch}
            onChange={(event) => {
              setInvoicePage(0);
              setInvoiceSearch(event.target.value);
            }}
          />
          <Select
            value={invoiceStatus || 'all'}
            onValueChange={(value) => {
              setInvoicePage(0);
              setInvoiceStatus(value === 'all' ? '' : value);
            }}
          >
            <SelectTrigger className="w-full" aria-label="فیلتر وضعیت فاکتور">
              <SelectValue>
                {invoiceStatusOptions.find(([value]) => value === (invoiceStatus || 'all'))?.[1]}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {invoiceStatusOptions.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={invoiceSort}
            onValueChange={(value) => {
              setInvoicePage(0);
              setInvoiceSort(value);
            }}
          >
            <SelectTrigger className="w-full" aria-label="مرتب‌سازی فاکتورها">
              <SelectValue>
                {invoiceSortOptions.find(([value]) => value === invoiceSort)?.[1] ?? 'مرتب‌سازی'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {invoiceSortOptions.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => window.print()}>
            چاپ
          </Button>
        </div>
        <Table className={compactTableClass}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12" />
              <TableHead>شماره</TableHead>
              <TableHead>تاریخ مالی</TableHead>
              <TableHead>مشتری</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>وصول</TableHead>
              <TableHead>مبلغ کل</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.rows.map((invoice) => (
              <AccountingInvoiceRows
                key={invoice.id}
                invoice={invoice}
                open={model.openInvoice === invoice.id}
                onToggle={() =>
                  model.setOpenInvoice((current) => (current === invoice.id ? null : invoice.id))
                }
                onRefund={() => void model.requestRefund(invoice)}
              />
            ))}
          </TableBody>
        </Table>
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={invoicePage === 0}
            onClick={() => setInvoicePage((page) => page - 1)}
          >
            قبلی
          </Button>
          <Button
            variant="outline"
            disabled={(invoicePage + 1) * 50 >= invoices.total}
            onClick={() => setInvoicePage((page) => page + 1)}
          >
            بعدی
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
