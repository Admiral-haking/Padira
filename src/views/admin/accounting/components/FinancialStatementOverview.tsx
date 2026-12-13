import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

import { money } from '../financial-operations-utils';
import type { FinancialData } from '../financial-operations-types';

type FinancialStatementOverviewProps = { data: FinancialData };

export function FinancialStatementOverview({ data }: FinancialStatementOverviewProps) {
  const issueCount = data.issues?.length ?? data.alerts.length;
  return (
    <div className="space-y-4">
      {issueCount ? (
        <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertDescription>{issueCount} مغایرت نیازمند بررسی است.</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <Metric label="درآمد" value={data.profitAndLoss.revenue} tone="success" />
        <Metric label="هزینه" value={data.profitAndLoss.expense} tone="danger" />
        <Metric label="سود خالص" value={data.profitAndLoss.netProfit} tone="info" />
        <Metric label="دارایی" value={data.balanceSheet.assets} tone="asset" />
        <Metric label="دریافتنی" value={data.receivables} tone="warning" />
        <Metric label="پرداختنی" value={data.payables} tone="neutral" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>جریان نقدی</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Metric label="ورودی نقد" value={data.cashFlow?.inflow ?? 0} tone="success" />
            <Metric label="خروجی نقد" value={data.cashFlow?.outflow ?? 0} tone="danger" />
            <Metric label="خالص نقد" value={data.cashFlow?.net ?? 0} tone="info" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>مانده نزد درگاه‌ها</CardTitle>
          </CardHeader>
          <CardContent>
            <Table className="[&_th]:h-10 [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-2">
              <TableHeader>
                <TableRow>
                  <TableHead>ارائه‌دهنده</TableHead>
                  <TableHead>شعبه</TableHead>
                  <TableHead>تراکنش</TableHead>
                  <TableHead>وصول</TableHead>
                  <TableHead>تسویه‌شده</TableHead>
                  <TableHead>در راه</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data.gatewaySubledger ?? []).map((row) => (
                  <TableRow key={`${row.provider}:${row.branchId}`}>
                    <TableCell>{row.provider}</TableCell>
                    <TableCell>{row.branchId}</TableCell>
                    <TableCell>{row.transactions}</TableCell>
                    <TableCell>{money(row.collected)}</TableCell>
                    <TableCell>{money(row.settled)}</TableCell>
                    <TableCell>{money(row.inTransit)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'success' | 'danger' | 'info' | 'asset' | 'warning' | 'neutral';
}) {
  const toneClasses = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200',
    danger: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200',
    info: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200',
    asset: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200',
    warning: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200',
    neutral: 'border-border bg-muted/40 text-foreground',
  }[tone];

  return (
    <div className={`min-h-[6.5rem] rounded-lg border p-3 ${toneClasses}`}>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 text-lg font-bold tabular-nums">
        {money(value)} <span className="text-xs font-normal">تومان</span>
      </p>
    </div>
  );
}
