import { renderBarcodeSvg } from '@/lib/barcode';
import type { LabelSenderInfo, OrderLabelRow } from '@/services/labels/orderLabelService';
import { escapeHtml } from './label-markup';
import type { OrderLabelSettings } from './labels-types';

/**
 * The parcel label. Built as an HTML string like the product label so the live
 * preview and the printed sheet are the same markup, and laid out for a
 * 100×150mm courier label — the size every Iranian carrier accepts.
 */

function fa(value: number | string) {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

function money(value: number) {
  return `${value.toLocaleString('fa-IR')} تومان`;
}

function jalaliDate(iso?: string) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(iso));
  } catch {
    return '';
  }
}

function row(label: string, value?: string) {
  if (!value) return '';
  return `<div class="ol-row"><span class="ol-k">${escapeHtml(label)}</span><span class="ol-v">${escapeHtml(value)}</span></div>`;
}

function party(title: string, lines: string, extraClass = '') {
  return `<section class="ol-party ${extraClass}">
    <h3 class="ol-party-title">${escapeHtml(title)}</h3>
    ${lines}
  </section>`;
}

function itemsTable(order: OrderLabelRow, settings: OrderLabelSettings) {
  if (!settings.fields.items || !order.lines.length) return '';

  const rows = order.lines
    .slice(0, settings.maxItems)
    .map((line) => {
      const name = [line.title, line.variantSummary].filter(Boolean).join(' — ');
      return `<tr>
        <td class="ol-item-name">${escapeHtml(name)}${
          settings.fields.itemSku && line.sku
            ? `<span class="ol-sku">${escapeHtml(line.sku)}</span>`
            : ''
        }</td>
        <td class="ol-item-qty">${fa(line.qty)}</td>
        ${settings.fields.itemPrice ? `<td class="ol-item-price">${escapeHtml(money(line.lineTotal))}</td>` : ''}
      </tr>`;
    })
    .join('');

  const hidden = order.lines.length - settings.maxItems;

  return `<section class="ol-items">
    <table>
      <thead>
        <tr>
          <th>شرح کالا</th>
          <th class="ol-item-qty">تعداد</th>
          ${settings.fields.itemPrice ? '<th class="ol-item-price">مبلغ</th>' : ''}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    ${hidden > 0 ? `<div class="ol-more">و ${fa(hidden)} قلم دیگر…</div>` : ''}
  </section>`;
}

function totals(order: OrderLabelRow, settings: OrderLabelSettings) {
  if (!settings.fields.totals) return '';
  return `<section class="ol-totals">
    ${row('جمع کالاها', money(order.subtotal))}
    ${order.discountTotal > 0 ? row('تخفیف', `−${money(order.discountTotal)}`) : ''}
    ${row('هزینهٔ ارسال', money(order.shippingTotal))}
    <div class="ol-row ol-grand"><span class="ol-k">مبلغ کل</span><span class="ol-v">${escapeHtml(money(order.grandTotal))}</span></div>
  </section>`;
}

function codBanner(order: OrderLabelRow, settings: OrderLabelSettings) {
  if (!settings.fields.codBanner || !order.payOnDelivery) return '';
  return `<div class="ol-cod">
    <span class="ol-cod-tag">پرداخت در محل</span>
    <span class="ol-cod-amount">${escapeHtml(money(order.grandTotal))}</span>
  </div>`;
}

function header(order: OrderLabelRow, sender: LabelSenderInfo, settings: OrderLabelSettings) {
  const logo =
    settings.fields.logo && sender.logoMediaId
      ? `<img class="ol-logo" src="/api/media/${encodeURIComponent(sender.logoMediaId)}" alt="" />`
      : '';
  const storeName = sender.storeName?.trim();

  return `<header class="ol-head">
    <div class="ol-brand">
      ${logo}
      ${
        storeName || (settings.fields.orderDate && order.createdAt)
          ? `<div>
        ${storeName ? `<div class="ol-store">${escapeHtml(storeName)}</div>` : ''}
        ${settings.fields.orderDate && order.createdAt ? `<div class="ol-date">${escapeHtml(jalaliDate(order.createdAt))}</div>` : ''}
      </div>`
          : ''
      }
    </div>
    <div class="ol-order-no">
      <span>سفارش</span>
      <strong>${escapeHtml(order.number)}</strong>
    </div>
  </header>`;
}

/** Inner HTML of one parcel label. */
export function buildOrderLabelHtml(
  order: OrderLabelRow,
  sender: LabelSenderInfo,
  settings: OrderLabelSettings,
): string {
  const { fields } = settings;
  const recipient = order.recipient;

  const recipientLines = [
    row('نام', recipient.name),
    fields.recipientPhone ? row('تلفن', recipient.phone) : '',
    row('نشانی', [recipient.state, recipient.city, recipient.address].filter(Boolean).join('، ')),
    fields.postalCode ? row('کد پستی', recipient.postalCode) : '',
  ].join('');

  const senderLines = [
    row('فروشگاه', sender.storeName),
    sender.phone ? row('تلفن', sender.phone) : '',
    sender.address ? row('نشانی', sender.address) : '',
  ].join('');

  const barcodeValue = order.trackingNumber || order.number;
  const barcode = renderBarcodeSvg(barcodeValue, {
    symbology: 'code128',
    height: 40,
    moduleWidth: 1.2,
    showText: false,
  });

  const barcodeBlock =
    fields.barcode && barcode.svg
      ? `<section class="ol-barcode">
          <div class="ol-bars">${barcode.svg}</div>
          <div class="ol-bars-num">${escapeHtml(barcode.displayValue)}</div>
          ${order.trackingNumber ? '<div class="ol-bars-cap">کد رهگیری مرسوله</div>' : '<div class="ol-bars-cap">شمارهٔ سفارش</div>'}
        </section>`
      : '';

  const meta = [
    order.transportName ? row('روش ارسال', order.transportName) : '',
    fields.weight && order.weightGrams ? row('وزن تقریبی', `${fa(order.weightGrams)} گرم`) : '',
    row('تعداد اقلام', fa(order.itemCount)),
  ].join('');

  return `
    ${header(order, sender, settings)}
    ${codBanner(order, settings)}
    <div class="ol-parties">
      ${party('گیرنده', recipientLines, 'ol-to')}
      ${fields.sender ? party('فرستنده', senderLines, 'ol-from') : ''}
    </div>
    ${meta ? `<section class="ol-meta">${meta}</section>` : ''}
    ${itemsTable(order, settings)}
    ${totals(order, settings)}
    ${barcodeBlock}
    ${settings.footerNote ? `<footer class="ol-foot">${escapeHtml(settings.footerNote)}</footer>` : ''}
  `;
}

/** Stylesheet for the parcel label, in millimetres so print matches preview. */
export function buildOrderLabelCss(settings: OrderLabelSettings): string {
  const { layout, fontScale } = settings;
  const size = (mm: number) => `${(mm * fontScale).toFixed(2)}mm`;
  const accent = settings.accentColor || '#C2410C';
  const pad = Math.max(2, layout.widthMm * 0.045).toFixed(2);

  return `
    .ol-sheet {
      display: grid;
      grid-template-columns: repeat(${layout.columns}, ${layout.widthMm}mm);
      grid-auto-rows: ${layout.heightMm}mm;
      column-gap: ${layout.gapXMm}mm;
      row-gap: ${layout.gapYMm}mm;
      justify-content: start;
      direction: rtl;
    }
    .ol {
      width: ${layout.widthMm}mm;
      height: ${layout.heightMm}mm;
      box-sizing: border-box;
      border: ${settings.showBorder ? '0.4mm solid #111' : '0.4mm solid transparent'};
      border-radius: 1.5mm;
      padding: ${pad}mm;
      display: flex;
      flex-direction: column;
      gap: ${(layout.heightMm * 0.012).toFixed(2)}mm;
      overflow: hidden;
      background: #fff;
      color: #111;
      font-family: Tahoma, Vazirmatn, IRANSansX, IRANSans, sans-serif;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .ol-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 2mm;
      border-bottom: 0.4mm solid ${accent};
      padding-bottom: 1mm;
    }
    .ol-brand { display: flex; align-items: center; gap: 1.8mm; min-width: 0; }
    .ol-logo { height: ${size(7)}; width: auto; max-width: ${layout.widthMm * 0.32}mm; object-fit: contain; }
    .ol-store { font-size: ${size(3.1)}; font-weight: 900; line-height: 1.2; }
    .ol-date { font-size: ${size(1.9)}; color: #666; margin-top: 0.3mm; }
    .ol-order-no { text-align: center; line-height: 1.25; white-space: nowrap; }
    .ol-order-no span { display: block; font-size: ${size(1.7)}; color: #666; }
    .ol-order-no strong { font-size: ${size(3)}; font-weight: 900; direction: ltr; display: block; }

    .ol-cod {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 2mm;
      background: ${accent};
      color: #fff;
      border-radius: 1mm;
      padding: 0.9mm 1.6mm;
    }
    .ol-cod-tag { font-size: ${size(2.2)}; font-weight: 800; letter-spacing: 0.02em; }
    .ol-cod-amount { font-size: ${size(2.8)}; font-weight: 900; }

    .ol-parties { display: flex; gap: 1.5mm; align-items: stretch; }
    .ol-party {
      flex: 1 1 0;
      min-width: 0;
      border: 0.25mm solid #c9c9c9;
      border-radius: 1mm;
      padding: 1mm 1.3mm;
    }
    .ol-to { flex: 1.35 1 0; border-color: #111; border-width: 0.4mm; }
    .ol-party-title {
      margin: 0 0 0.6mm;
      font-size: ${size(1.9)};
      font-weight: 800;
      color: ${accent};
      letter-spacing: 0.02em;
    }
    .ol-to .ol-party-title { color: #111; }
    .ol-row { display: flex; gap: 1mm; font-size: ${size(2)}; line-height: 1.45; }
    .ol-k { color: #666; flex: 0 0 auto; min-width: ${size(9)}; }
    .ol-v { font-weight: 700; min-width: 0; word-break: break-word; }
    .ol-to .ol-v { font-size: ${size(2.15)}; }

    .ol-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6mm 3mm;
      border-block: 0.25mm solid #ddd;
      padding: 0.8mm 0;
    }
    .ol-meta .ol-row { font-size: ${size(1.9)}; }
    .ol-meta .ol-k { min-width: auto; }

    .ol-items { flex: 1 1 auto; min-height: 0; overflow: hidden; }
    .ol-items table { width: 100%; border-collapse: collapse; font-size: ${size(1.95)}; }
    .ol-items th {
      text-align: start;
      font-size: ${size(1.8)};
      color: #555;
      border-bottom: 0.3mm solid #999;
      padding-bottom: 0.5mm;
      font-weight: 700;
    }
    .ol-items td { padding: 0.55mm 0; border-bottom: 0.2mm dotted #ccc; vertical-align: top; }
    .ol-item-name { font-weight: 600; }
    .ol-sku {
      display: block;
      font-size: ${size(1.6)};
      color: #777;
      font-family: monospace;
      direction: ltr;
    }
    .ol-item-qty { width: ${size(8)}; text-align: center; font-weight: 800; }
    .ol-item-price { width: ${size(20)}; text-align: end; white-space: nowrap; }
    .ol-more { font-size: ${size(1.8)}; color: #777; padding-top: 0.5mm; }

    .ol-totals { border-top: 0.3mm solid #999; padding-top: 0.7mm; }
    .ol-totals .ol-row { justify-content: space-between; font-size: ${size(1.95)}; }
    .ol-totals .ol-k { min-width: auto; }
    .ol-grand { font-size: ${size(2.6)} !important; font-weight: 900; margin-top: 0.4mm; }
    .ol-grand .ol-k, .ol-grand .ol-v { color: ${accent}; }

    .ol-barcode { text-align: center; margin-top: auto; }
    .ol-bars { width: 100%; height: ${settings.barcodeHeightMm}mm; }
    .ol-bars svg { display: block; width: 100%; height: 100%; }
    .ol-bars-num {
      font-family: monospace;
      font-size: ${size(2.2)};
      font-weight: 700;
      letter-spacing: 0.08em;
      direction: ltr;
      line-height: 1.1;
    }
    .ol-bars-cap { font-size: ${size(1.7)}; color: #666; }
    .ol-foot {
      border-top: 0.25mm dashed #bbb;
      padding-top: 0.6mm;
      font-size: ${size(1.8)};
      color: #555;
      text-align: center;
    }
  `;
}

export function buildOrderSheetHtml(
  orders: OrderLabelRow[],
  sender: LabelSenderInfo,
  settings: OrderLabelSettings,
): string {
  const cells = orders
    .map((order) => `<div class="ol">${buildOrderLabelHtml(order, sender, settings)}</div>`)
    .join('');
  return `<div class="ol-sheet">${cells}</div>`;
}

export function buildOrderPageCss(settings: OrderLabelSettings): string {
  const { layout } = settings;
  if (layout.mode === 'sheet') {
    const width = layout.pageWidthMm ?? 210;
    const height = layout.pageHeightMm ?? 297;
    return `@page { size: ${width}mm ${height}mm; margin: ${layout.marginYMm}mm ${layout.marginXMm}mm; }`;
  }
  const pageWidth = layout.columns * layout.widthMm + (layout.columns - 1) * layout.gapXMm;
  return `@page { size: ${pageWidth}mm ${layout.heightMm}mm; margin: 0; }`;
}

/** Complete document handed to the print iframe. */
export function buildOrderPrintDocument(
  orders: OrderLabelRow[],
  sender: LabelSenderInfo,
  settings: OrderLabelSettings,
): string {
  return `<!doctype html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>چاپ لیبل سفارش</title>
<style>
  ${buildOrderPageCss(settings)}
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; }
  ${buildOrderLabelCss(settings)}
</style>
</head>
<body>${buildOrderSheetHtml(orders, sender, settings)}</body>
</html>`;
}
