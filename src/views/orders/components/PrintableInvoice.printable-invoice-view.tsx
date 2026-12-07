import { Box, Typography } from '@mui/material';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import type { Invoice, SiteInfo } from '../orders-types';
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

  const cellStyle: React.CSSProperties = {
    padding: '8px 10px',
    fontSize: 12,
    borderBottom: '1px solid #e5e7eb',
    textAlign: 'right',
    verticalAlign: 'middle',
  };
  const headerCellStyle: React.CSSProperties = {
    ...cellStyle,
    backgroundColor: '#f8fafc',
    fontWeight: 800,
    color: '#374151',
    fontSize: 11,
  };

  return (
    <Box
      sx={{
        width: '210mm',
        minHeight: '297mm',
        p: '12mm',
        bgcolor: '#fff',
        color: '#111827',
        direction: 'rtl',
        fontFamily: '"Tahoma", "Vazirmatn", Arial, sans-serif',
        fontSize: 13,
      }}
    >
      {/* ── Header ── */}
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          pb: '8mm',
          mb: '6mm',
          borderBottom: '2px solid #111827',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {logoSrc ? (
            <Box
              component="img"
              src={logoSrc}
              alt={appName}
              sx={{ width: 52, height: 52, objectFit: 'contain', borderRadius: 1 }}
            />
          ) : (
            <Box
              sx={{
                width: 52,
                height: 52,
                borderRadius: 1,
                background: 'linear-gradient(135deg, #0f766e, #1e3a5f)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ReceiptLongRoundedIcon sx={{ color: '#fff', fontSize: 28 }} />
            </Box>
          )}
          <Box>
            <Typography sx={{ fontSize: 18, fontWeight: 900, lineHeight: 1.2 }}>
              {appName}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ textAlign: 'left' }}>
          <Typography sx={{ fontSize: 22, fontWeight: 900, color: '#0f766e', mb: 0.5 }}>
            فاکتور رسمی
          </Typography>
          <Typography sx={{ fontSize: 11, color: '#6b7280' }}>
            شماره سفارش: <strong>{order.number}</strong>
          </Typography>
          <Typography sx={{ fontSize: 11, color: '#6b7280' }}>
            تاریخ: <strong>{formatDateTime(order.createdAt)}</strong>
          </Typography>
        </Box>
      </Box>

      {/* ── Customer & Shipping ── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4mm', mb: '6mm' }}>
        <Box sx={{ border: '1px solid #e5e7eb', borderRadius: '6px', p: '10px' }}>
          <Typography
            sx={{
              fontSize: 10,
              color: '#6b7280',
              mb: 0.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            اطلاعات خریدار
          </Typography>
          <Typography sx={{ fontSize: 14, fontWeight: 800 }}>{customerName}</Typography>
          {order.addressSnapshot?.phone ? (
            <Typography sx={{ fontSize: 12, color: '#374151', mt: 0.25 }}>
              📞 {order.addressSnapshot.phone}
            </Typography>
          ) : null}
          {order.addressSnapshot?.postalCode ? (
            <Typography sx={{ fontSize: 11, color: '#6b7280', mt: 0.25 }}>
              کد پستی: {order.addressSnapshot.postalCode}
            </Typography>
          ) : null}
        </Box>
        <Box sx={{ border: '1px solid #e5e7eb', borderRadius: '6px', p: '10px' }}>
          <Typography
            sx={{
              fontSize: 10,
              color: '#6b7280',
              mb: 0.5,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            اطلاعات ارسال
          </Typography>
          <Typography sx={{ fontSize: 12, fontWeight: 800 }}>{order.transportName}</Typography>
          {fullAddress ? (
            <Typography sx={{ fontSize: 11, color: '#374151', mt: 0.25, lineHeight: 1.5 }}>
              {fullAddress}
            </Typography>
          ) : null}
          {trackingCode ? (
            <Typography sx={{ fontSize: 11, color: '#0f766e', mt: 0.5, fontWeight: 700 }}>
              کد رهگیری: {trackingCode}
            </Typography>
          ) : null}
        </Box>
      </Box>

      {/* ── Items Table ── */}
      <Box sx={{ mb: '6mm', border: '1px solid #e5e7eb', borderRadius: '6px', overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', direction: 'rtl' }}>
          <thead>
            <tr>
              <th style={{ ...headerCellStyle, width: 28 }}>#</th>
              <th style={{ ...headerCellStyle, width: 52 }}></th>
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
                  <td style={{ ...cellStyle, textAlign: 'center', color: '#9ca3af' }}>
                    {index + 1}
                  </td>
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
                      <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>{specs}</div>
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
      </Box>

      {/* ── Totals ── */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: '8mm' }}>
        <Box
          sx={{
            width: '55mm',
            border: '1px solid #e5e7eb',
            borderRadius: '6px',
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
            <Box
              key={label}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                px: '8px',
                py: '5px',
                borderBottom: '1px solid #f3f4f6',
                fontSize: 11,
                color: '#374151',
              }}
            >
              <span>{label}</span>
              <span>{value}</span>
            </Box>
          ))}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              px: '8px',
              py: '7px',
              background: '#111827',
              color: '#fff',
              fontWeight: 900,
              fontSize: 13,
            }}
          >
            <span>مبلغ پرداختی</span>
            <span>{formatPrice(order.grandTotal)}</span>
          </Box>
        </Box>
      </Box>

      {/* ── Footer ── */}
      <Box sx={{ borderTop: '1px solid #e5e7eb', pt: '4mm', textAlign: 'center' }}>
        <Typography sx={{ fontSize: 11, color: '#6b7280' }}>
          با تشکر از خرید شما — {appName} — درگاه پرداخت:{' '}
          {getPaymentGatewayLabel(order.paymentMethod)}
        </Typography>
      </Box>
    </Box>
  );
}
