'use client';

import { Fragment } from 'react';
import { ChevronDown } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { InvoiceRow } from '../accounting-types';

const money = (value: number) => new Intl.NumberFormat('fa-IR').format(Math.round(value || 0));
const count = (value: number) => new Intl.NumberFormat('fa-IR').format(value || 0);

type Props = {
  invoice: InvoiceRow;
  open: boolean;
  onToggle: () => void;
  onRefund: () => void;
};

export default function AccountingInvoiceRows({ invoice, open, onToggle, onRefund }: Props) {
  const paymentLabel = !invoice.payment
    ? 'بدون تراکنش'
    : invoice.payment.discrepancy !== 0
      ? 'مغایرت مبلغ'
      : invoice.payment.settledAt
        ? 'تسویه‌شده'
        : 'وصول‌شده';
  const paymentClass = !invoice.payment || invoice.payment.discrepancy !== 0
    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
    : invoice.payment.settledAt
      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200'
      : 'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200';

  return (
    <Fragment>
      <TableRow>
        <TableCell className="w-12 px-2">
          <Button
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label={open ? 'بستن اقلام فاکتور' : 'نمایش اقلام فاکتور'}
            aria-expanded={open}
            aria-controls={`invoice-lines-${invoice.id}`}
            onClick={onToggle}
          >
            <ChevronDown className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </Button>
        </TableCell>
        <TableCell>{invoice.number}</TableCell>
        <TableCell>
          {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'short' }).format(
            new Date(invoice.financialDate),
          )}
        </TableCell>
        <TableCell>{invoice.customer || '—'}</TableCell>
        <TableCell>
          <Badge variant="outline">{invoice.status}</Badge>
        </TableCell>
        <TableCell>
          <Badge variant="outline" className={paymentClass}>{paymentLabel}</Badge>
        </TableCell>
        <TableCell className="font-medium tabular-nums">{money(invoice.grandTotal)}</TableCell>
      </TableRow>
      {open ? (
        <TableRow id={`invoice-lines-${invoice.id}`} className="bg-muted/30 hover:bg-muted/30">
          <TableCell colSpan={7} className="p-3">
            <div className="space-y-3">
              <Table className="bg-background [&_th]:h-10 [&_th]:px-3 [&_th]:py-2 [&_td]:px-3 [&_td]:py-2">
                <TableHeader>
                  <TableRow>
                    <TableHead>کالا</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>تعداد</TableHead>
                    <TableHead>قیمت واحد</TableHead>
                    <TableHead>جمع</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.lines.map((line, index) => (
                    <TableRow key={`${line.sku}-${index}`}>
                      <TableCell>
                        <div>{line.title}</div>
                        {line.variantSummary ? (
                          <div className="mt-1 text-xs text-muted-foreground">
                            {line.variantSummary}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell>{line.sku}</TableCell>
                      <TableCell>{count(line.qty)}</TableCell>
                      <TableCell>{money(line.unitPrice)}</TableCell>
                      <TableCell>{money(line.lineTotal)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <span>جمع اقلام: {money(invoice.subtotal)}</span>
                <span>تخفیف: {money(invoice.discountTotal)}</span>
                <span>ارسال: {money(invoice.shippingTotal)}</span>
                <strong>پرداختی: {money(invoice.grandTotal)}</strong>
                {invoice.payment ? (
                  <span>
                    تراکنش: {invoice.payment.gateway} / {invoice.payment.refId || 'بدون مرجع'} /{' '}
                    {money(invoice.payment.amount)}
                  </span>
                ) : null}
                {invoice.refund ? (
                  <span>
                    بازپرداخت: {money(invoice.refund.amount)} ({invoice.refund.status})
                  </span>
                ) : null}
                {invoice.status === 'paid' && !invoice.refund ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-300 text-amber-800 hover:bg-amber-50"
                    onClick={onRefund}
                  >
                    بازپرداخت کامل
                  </Button>
                ) : null}
              </div>
            </div>
          </TableCell>
        </TableRow>
      ) : null}
    </Fragment>
  );
}
