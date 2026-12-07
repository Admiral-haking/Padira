'use client';

import { forwardRef } from 'react';
import { Box, Table, TableHead, TableRow, TableBody, TableCell } from '@mui/material';
import { defaultFont } from '@/theme';
import { useSiteInfo } from '@/hooks/admin/site-settings/hooks';
import { formatToman } from '../constants';
import { receiptDateFormatter, type InvoiceView } from '../detail-helpers';

interface ReceiptToPrintProps {
  invoice: InvoiceView;
}

// NOTE: 80mm thermal-printer receipt rendered for printing. Colors are
// intentionally fixed (black ink on white paper) and must NOT use theme
// palette vars — those would adapt to dark mode and print unreadable.
const ReceiptToPrint = forwardRef<HTMLDivElement, ReceiptToPrintProps>(({ invoice }, ref) => {
  const { data } = useSiteInfo();
  const shippingAmount =
    invoice.shippingPaymentMethod === 'on_delivery' ? invoice.shippingPrice : invoice.shippingTotal;
  const vatAmount = Math.max(
    0,
    invoice.grandTotal - (invoice.subtotal - invoice.discountTotal + shippingAmount),
  );
  const customerName = [invoice.addressSnapshot?.fname, invoice.addressSnapshot?.lname]
    .filter(Boolean)
    .join(' ');
  const printableDate = receiptDateFormatter.format(new Date(invoice.createdAt));

  return (
    <Box
      ref={ref}
      sx={{
        width: '80mm',
        px: 2,
        py: 3,
        fontFamily: defaultFont.style.fontFamily,
        fontSize: '12px',
        color: '#000',
        backgroundColor: '#fff',
        '& *': {
          fontFamily: defaultFont.style.fontFamily,
          fontSize: '12px',
          color: '#000',
        },
      }}
    >
      <Box sx={{ textAlign: 'center', fontSize: '14px', mb: 1 }}>{data?.appName}</Box>
      <Box sx={{ textAlign: 'center', fontSize: '11px', mb: 1 }}>{printableDate}</Box>
      <Box sx={{ textAlign: 'center', fontSize: '11px', mb: 2 }}>سفارش #{invoice.number}</Box>

      <Box sx={{ mb: 1 }}>
        <Table size="small" sx={{ minWidth: 0 }}>
          <TableHead>
            <TableRow sx={{ backgroundColor: '#111', '& *': { color: '#FFF' } }}>
              <TableCell>محصول</TableCell>
              <TableCell width={10}>ت</TableCell>
              <TableCell>ق.واحد</TableCell>
              <TableCell>جمع</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {invoice.lines.map((line) => {
              const qty = line.quantity ?? line.requestedQty ?? 1;
              const unitPrice = line.unitPriceEffective ?? line.unitPriceBase ?? 0;
              const lineTotal = line.lineTotal ?? unitPrice * (qty || 1);
              return (
                <TableRow key={line.id}>
                  <TableCell>{line.title}</TableCell>
                  <TableCell>{qty}</TableCell>
                  <TableCell sx={{ fontSize: 10, color: '#000' }}>
                    {formatToman(unitPrice).replace('تومان', '').trim()}
                  </TableCell>
                  <TableCell sx={{ fontSize: 10, color: '#000' }}>
                    {formatToman(lineTotal).replace('تومان', '').trim()}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Box>

      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>جمع کل</span>
        <span>{formatToman(invoice.subtotal)}</span>
      </Box>
      {invoice.discountTotal > 0 ? (
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>تخفیف</span>
          <span>-{formatToman(invoice.discountTotal)}</span>
        </Box>
      ) : null}
      <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>ارسال</span>
        <span>{formatToman(shippingAmount)}</span>
      </Box>
      {vatAmount > 0 ? (
        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>مالیات</span>
          <span>{formatToman(vatAmount)}</span>
        </Box>
      ) : null}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
        <span>مبلغ قابل پرداخت</span>
        <span>{formatToman(invoice.grandTotal)}</span>
      </Box>

      <Box sx={{ mt: 2 }}>
        <Box>مشتری: {customerName || '—'}</Box>
        <Box>تلفن: {invoice.addressSnapshot?.phone ?? '—'}</Box>
        <Box>
          ادرس: {invoice.addressSnapshot?.state ?? '—'}, {invoice.addressSnapshot?.city ?? '—'},{' '}
          {invoice.addressSnapshot?.address ?? '—'}
        </Box>
      </Box>

      <Box sx={{ textAlign: 'center', my: 1 }}>------------------------------</Box>
      <Box sx={{ textAlign: 'center', fontSize: '11px' }}>{data?.addresses?.[0].address}</Box>
      <Box sx={{ textAlign: 'center', fontSize: '11px' }}>از خرید شما متشکریم</Box>
    </Box>
  );
});

ReceiptToPrint.displayName = 'ReceiptToPrint';

export default ReceiptToPrint;
