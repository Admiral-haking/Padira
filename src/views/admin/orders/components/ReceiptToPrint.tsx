'use client';

import { forwardRef } from 'react';

import { useSiteInfo } from '@/hooks/admin/site-settings/hooks';
import { defaultFont } from '@/theme/font';
import { formatToman } from '../constants';
import { receiptDateFormatter, type InvoiceView } from '../detail-helpers';

interface ReceiptToPrintProps {
  invoice: InvoiceView;
}

// Thermal-printer receipt: fixed black-on-white styles keep it readable in print.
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
  const cellStyle = { border: '1px solid #111', padding: '3px 2px', verticalAlign: 'top' };

  return (
    <div
      ref={ref}
      dir="rtl"
      style={{
        width: '80mm',
        padding: '12px 8px',
        fontFamily: defaultFont.style.fontFamily,
        fontSize: '12px',
        lineHeight: 1.45,
        color: '#000',
        backgroundColor: '#fff',
      }}
    >
      <div style={{ textAlign: 'center', fontSize: '14px', marginBottom: 4 }}>{data?.appName}</div>
      <div style={{ textAlign: 'center', fontSize: '11px', marginBottom: 4 }}>{printableDate}</div>
      <div style={{ textAlign: 'center', fontSize: '11px', marginBottom: 8 }}>
        سفارش #{invoice.number}
      </div>

      <table
        style={{
          width: '100%',
          marginBottom: 8,
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          fontSize: '12px',
          color: '#000',
        }}
      >
        <thead>
          <tr style={{ backgroundColor: '#111', color: '#fff' }}>
            <th style={{ ...cellStyle, color: '#fff', fontWeight: 700 }}>محصول</th>
            <th style={{ ...cellStyle, width: 18, color: '#fff', fontWeight: 700 }}>ت</th>
            <th style={{ ...cellStyle, color: '#fff', fontWeight: 700 }}>ق.واحد</th>
            <th style={{ ...cellStyle, color: '#fff', fontWeight: 700 }}>جمع</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line) => {
            const qty = line.quantity ?? line.requestedQty ?? 1;
            const unitPrice = line.unitPriceEffective ?? line.unitPriceBase ?? 0;
            const lineTotal = line.lineTotal ?? unitPrice * (qty || 1);
            return (
              <tr key={line.id}>
                <td style={cellStyle}>{line.title}</td>
                <td style={cellStyle}>{qty}</td>
                <td style={{ ...cellStyle, fontSize: 10 }}>
                  {formatToman(unitPrice).replace('تومان', '').trim()}
                </td>
                <td style={{ ...cellStyle, fontSize: 10 }}>
                  {formatToman(lineTotal).replace('تومان', '').trim()}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>جمع کل</span>
        <span>{formatToman(invoice.subtotal)}</span>
      </div>
      {invoice.discountTotal > 0 ? (
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>تخفیف</span>
          <span>-{formatToman(invoice.discountTotal)}</span>
        </div>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>ارسال</span>
        <span>{formatToman(shippingAmount)}</span>
      </div>
      {vatAmount > 0 ? (
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>مالیات</span>
          <span>{formatToman(vatAmount)}</span>
        </div>
      ) : null}
      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
        <span>مبلغ قابل پرداخت</span>
        <span>{formatToman(invoice.grandTotal)}</span>
      </div>

      <div style={{ marginTop: 8 }}>
        <div>مشتری: {customerName || '—'}</div>
        <div>تلفن: {invoice.addressSnapshot?.phone ?? '—'}</div>
        <div>
          ادرس: {invoice.addressSnapshot?.state ?? '—'}, {invoice.addressSnapshot?.city ?? '—'},{' '}
          {invoice.addressSnapshot?.address ?? '—'}
        </div>
      </div>

      <div style={{ textAlign: 'center', margin: '4px 0' }}>------------------------------</div>
      <div style={{ textAlign: 'center', fontSize: '11px' }}>{data?.addresses?.[0].address}</div>
      <div style={{ textAlign: 'center', fontSize: '11px' }}>از خرید شما متشکریم</div>
    </div>
  );
});

ReceiptToPrint.displayName = 'ReceiptToPrint';

export default ReceiptToPrint;
