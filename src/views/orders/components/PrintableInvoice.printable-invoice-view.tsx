import type { CSSProperties } from 'react';
import {
  cleanVariantSummary,
  formatDateTime,
  formatPrice,
  getLineImageSrc,
  getPaymentGatewayLabel,
  stringifyId,
  tomanFormatter,
} from '../orders-helpers';

import type { usePrintableInvoiceController } from './PrintableInvoice.printable-invoice-controller';

type Model = ReturnType<typeof usePrintableInvoiceController>;

export function renderPrintableInvoice(model: Model) {
  const { order, siteInfo } = model;
  if (!order) return null;

  const appName = siteInfo?.appName || 'فروشگاه';
  const logoId =
    siteInfo?.logo?.thumbId ?? siteInfo?.logo?.mobileId ?? siteInfo?.logo?.originalId ?? '';
  const logoSrc = logoId ? `/api/media/${logoId}` : null;
  const customerName =
    [order.addressSnapshot?.fname, order.addressSnapshot?.lname].filter(Boolean).join(' ') ||
    'مشتری گرامی';
  const trackingCode = order.progress?.packagedPostedTrackingNumber?.trim();
  const fullAddress = [
    order.addressSnapshot?.state,
    order.addressSnapshot?.city,
    order.addressSnapshot?.address,
  ]
    .filter(Boolean)
    .join('، ');

  const cellStyle: CSSProperties = {
    padding: '8px 10px',
    fontSize: 12,
    borderBottom: '1px solid #e5e7eb',
    textAlign: 'right',
    verticalAlign: 'middle',
  };
  const headerCellStyle: CSSProperties = {
    ...cellStyle,
    backgroundColor: '#f8fafc',
    fontWeight: 800,
    color: '#374151',
    fontSize: 11,
  };
  const pageStyle: CSSProperties = {
    boxSizing: 'border-box',
    width: '210mm',
    minHeight: '297mm',
    padding: '12mm',
    backgroundColor: '#fff',
    color: '#111827',
    direction: 'rtl',
    fontFamily: 'Tahoma, Vazirmatn, Arial, sans-serif',
    fontSize: 13,
  };
  const sectionStyle: CSSProperties = {
    border: '1px solid #e5e7eb',
    borderRadius: 6,
    padding: 10,
  };

  return (
    <article style={pageStyle} aria-label={`فاکتور سفارش ${order.number}`}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '8mm',
          marginBottom: '6mm',
          borderBottom: '2px solid #111827',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={appName}
              style={{ width: 52, height: 52, objectFit: 'contain', borderRadius: 6 }}
            />
          ) : (
            <div
              aria-hidden="true"
              style={{
                width: 52,
                height: 52,
                borderRadius: 6,
                background: 'linear-gradient(135deg, #0f766e, #1e3a5f)',
                display: 'grid',
                placeItems: 'center',
                color: '#fff',
                fontSize: 26,
                fontWeight: 900,
              }}
            >
              پ
            </div>
          )}
          <strong style={{ fontSize: 18 }}>{appName}</strong>
        </div>
        <div style={{ textAlign: 'left' }}>
          <h1 style={{ margin: '0 0 4px', fontSize: 22, color: '#0f766e' }}>فاکتور خرید</h1>
          <p style={{ margin: 0, fontSize: 11, color: '#6b7280' }}>
            شماره سفارش: <strong>{order.number}</strong>
          </p>
          <p style={{ margin: '3px 0 0', fontSize: 11, color: '#6b7280' }}>
            تاریخ: <strong>{formatDateTime(order.createdAt)}</strong>
          </p>
        </div>
      </header>

      <section
        aria-label="اطلاعات خریدار و ارسال"
        style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4mm', marginBottom: '6mm' }}
      >
        <div style={sectionStyle}>
          <h2 style={{ margin: '0 0 5px', fontSize: 10, color: '#6b7280' }}>اطلاعات خریدار</h2>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 800 }}>{customerName}</p>
          {order.addressSnapshot?.phone ? (
            <p style={{ margin: '3px 0 0', fontSize: 12, color: '#374151' }}>
              تلفن: {order.addressSnapshot.phone}
            </p>
          ) : null}
          {order.addressSnapshot?.postalCode ? (
            <p style={{ margin: '3px 0 0', fontSize: 11, color: '#6b7280' }}>
              کد پستی: {order.addressSnapshot.postalCode}
            </p>
          ) : null}
        </div>
        <div style={sectionStyle}>
          <h2 style={{ margin: '0 0 5px', fontSize: 10, color: '#6b7280' }}>اطلاعات ارسال</h2>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 800 }}>{order.transportName}</p>
          {fullAddress ? (
            <p style={{ margin: '3px 0 0', fontSize: 11, color: '#374151', lineHeight: 1.5 }}>
              {fullAddress}
            </p>
          ) : null}
          {trackingCode ? (
            <p style={{ margin: '5px 0 0', fontSize: 11, color: '#0f766e', fontWeight: 700 }}>
              کد رهگیری: {trackingCode}
            </p>
          ) : null}
        </div>
      </section>

      <section
        aria-label="اقلام سفارش"
        style={{ marginBottom: '6mm', border: '1px solid #e5e7eb', borderRadius: 6, overflow: 'hidden' }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse', direction: 'rtl' }}>
          <thead>
            <tr>
              <th style={{ ...headerCellStyle, width: 28 }}>ردیف</th>
              <th style={{ ...headerCellStyle, width: 52 }}>تصویر</th>
              <th style={headerCellStyle}>کالا</th>
              <th style={{ ...headerCellStyle, width: 70, textAlign: 'center' }}>تعداد</th>
              <th style={{ ...headerCellStyle, width: 120, textAlign: 'left' }}>قیمت (تومان)</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map((line, index) => {
              const specs = line.variantSummary ? cleanVariantSummary(line.variantSummary) : '';
              return (
                <tr
                  key={`${stringifyId(line.variantId)}-${index}`}
                  style={{ backgroundColor: index % 2 === 0 ? '#fff' : '#f9fafb' }}
                >
                  <td style={{ ...cellStyle, textAlign: 'center', color: '#9ca3af' }}>{index + 1}</td>
                  <td style={{ ...cellStyle, textAlign: 'center' }}>
                    <img
                      src={getLineImageSrc(line)}
                      alt={line.title}
                      style={{
                        width: 44,
                        height: 44,
                        objectFit: 'cover',
                        borderRadius: 4,
                        display: 'block',
                        margin: '0 auto',
                      }}
                    />
                  </td>
                  <td style={cellStyle}>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{line.title}</div>
                    {specs ? (
                      <div style={{ marginTop: 2, fontSize: 11, color: '#6b7280' }}>{specs}</div>
                    ) : null}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'center', fontWeight: 700 }}>
                    {line.priceModel === 'fixed'
                      ? `${line.qty ?? 0} عدد`
                      : `${line.requestedQty ?? 0} ${line.requestedUnit ?? line.unitOfMeasure ?? ''}`}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'left', fontWeight: 700 }}>
                    {tomanFormatter.format(Math.max(0, line.lineTotal))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section aria-label="جمع سفارش" style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8mm' }}>
        <div
          style={{
            width: '55mm',
            border: '1px solid #e5e7eb',
            borderRadius: 6,
            overflow: 'hidden',
          }}
        >
          {[
            { label: 'جمع کالاها', value: formatPrice(order.subtotal) },
            { label: 'تخفیف', value: `- ${formatPrice(order.discountTotal)}` },
            ...(order.shippingPaymentMethod === 'on_delivery'
              ? [{ label: 'هزینه ارسال', value: 'پرداخت هنگام تحویل' }]
              : [{ label: 'هزینه ارسال', value: formatPrice(order.shippingTotal) }]),
          ].map(({ label, value }) => (
            <div
              key={label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '5px 8px',
                borderBottom: '1px solid #f3f4f6',
                fontSize: 11,
                color: '#374151',
              }}
            >
              <span>{label}</span>
              <span>{value}</span>
            </div>
          ))}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '7px 8px',
              background: '#111827',
              color: '#fff',
              fontWeight: 900,
              fontSize: 13,
            }}
          >
            <span>مبلغ پرداختی</span>
            <span>{formatPrice(order.grandTotal)}</span>
          </div>
        </div>
      </section>

      <footer style={{ borderTop: '1px solid #e5e7eb', paddingTop: '4mm', textAlign: 'center' }}>
        <p style={{ margin: 0, fontSize: 11, color: '#6b7280' }}>
          با تشکر از خرید شما — {appName} — درگاه پرداخت: {getPaymentGatewayLabel(order.paymentMethod)}
        </p>
      </footer>
    </article>
  );
}
