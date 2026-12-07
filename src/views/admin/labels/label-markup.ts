import { renderBarcodeSvg } from '@/lib/barcode';
import { buildThemeCss } from './label-themes';
import { DEFAULT_LABEL_ELEMENT_LAYOUTS } from './label-presets';
import type {
  LabelCodeSource,
  LabelElementKey,
  LabelElementLayout,
  LabelQueueItem,
  LabelSettings,
  LabelVariantRow,
} from './labels-types';

/**
 * The label is built as an HTML string rather than JSX so the on-screen preview
 * and the document handed to the printer are literally the same markup — the
 * only way a WYSIWYG label editor stays honest across a print dialog.
 */

const MARKET_SHORT: Record<string, string> = {
  digikala: 'دیجی‌کالا',
  snapp: 'اسنپ‌شاپ',
  basalaam: 'باسلام',
};

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fa(value: number | string) {
  return String(value).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
}

/** The value the barcode encodes, following the operator's chosen source. */
export function resolveLabelCode(item: LabelVariantRow, source: LabelCodeSource): string {
  if (source === 'sku') return item.sku ?? '';
  if (source === 'barcode') return item.barcode ?? '';
  const market = item.sellerCodes.find((entry) => entry.service === source);
  return market?.code || market?.serviceVariantId || '';
}

/** Human-readable reason a queued row cannot be printed, or null when it can. */
export function labelCodeIssue(item: LabelVariantRow, settings: LabelSettings): string | null {
  // Nothing is encoded when the barcode block is switched off, so an
  // unencodable code is not an issue the operator has to act on.
  if (!elementIsVisible(settings, 'barcode')) return null;
  const code = resolveLabelCode(item, settings.codeSource);
  if (!code) return 'کدی برای منبع انتخاب‌شده ثبت نشده است.';
  return renderBarcodeSvg(code, { symbology: settings.symbology }).error ?? null;
}

function attributesText(item: LabelVariantRow) {
  const parts = item.attributes.map((attr) => `${attr.label || attr.key}: ${attr.value}`);
  if (item.colorName && !item.attributes.some((attr) => attr.value === item.colorName)) {
    parts.unshift(`رنگ: ${item.colorName}`);
  }
  return parts.slice(0, 4).join(' · ');
}

function priceText(item: LabelVariantRow, settings: LabelSettings) {
  const amount = settings.priceMode === 'final' ? item.finalPrice : item.price;
  if (!amount) return '';
  return `${amount.toLocaleString('fa-IR')} تومان`;
}

function sellerCodesText(item: LabelVariantRow) {
  return item.sellerCodes
    .map((entry) => {
      const value = entry.code || entry.serviceVariantId;
      return value ? `${MARKET_SHORT[entry.service] ?? entry.service}: ${value}` : '';
    })
    .filter(Boolean)
    .join(' · ');
}

function row(className: string, content: string) {
  return content ? `<div class="${className}">${content}</div>` : '';
}

function clamp(value: unknown, minimum: number, maximum: number, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(maximum, Math.max(minimum, parsed)) : fallback;
}

function elementLayout(settings: LabelSettings, key: LabelElementKey): LabelElementLayout {
  return {
    ...DEFAULT_LABEL_ELEMENT_LAYOUTS[key],
    ...(settings.elementLayouts?.[key] ?? {}),
  };
}

function elementIsVisible(settings: LabelSettings, key: LabelElementKey) {
  // Every block — the barcode included — is both a content switch and, in free
  // composition, an individually hideable layer.
  return elementLayout(settings, key).visible && Boolean(settings.fields[key]);
}

function elementStyle(settings: LabelSettings, key: LabelElementKey) {
  const layout = elementLayout(settings, key);
  const align = layout.align === 'left' || layout.align === 'center' ? layout.align : 'right';
  return [
    `--lb-x:${clamp(layout.x, 0, 100, 0)}%`,
    `--lb-y:${clamp(layout.y, 0, 100, 0)}%`,
    `--lb-w:${clamp(layout.width, 1, 100, 100)}%`,
    `--lb-h:${clamp(layout.height, 1, 100, 10)}%`,
    `--lb-font-scale:${clamp(layout.fontScale, 0.4, 3, 1)}`,
    `--lb-z:${Math.round(clamp(layout.zIndex, 0, 20, 1))}`,
    `text-align:${align}`,
  ].join(';');
}

function freeElement(
  settings: LabelSettings,
  key: LabelElementKey,
  content: string,
  className = '',
) {
  if (!content || !elementIsVisible(settings, key)) return '';
  return `<div class="lb-el lb-el-${key}${className ? ` ${className}` : ''}" data-label-element="${key}" style="${elementStyle(settings, key)}">${content}</div>`;
}

function buildFreeLabelHtml(item: LabelVariantRow, settings: LabelSettings): string {
  const code = resolveLabelCode(item, settings.codeSource);
  const barcode = renderBarcodeSvg(code, {
    symbology: settings.symbology,
    height: 40,
    moduleWidth: 1.4,
    showText: false,
  });
  const barcodeContent = barcode.svg
    ? `<div class="lb-bars">${barcode.svg}</div>`
    : `<div class="lb-code-empty">${escapeHtml(barcode.error ?? 'بدون کد')}</div>`;

  return [
    freeElement(
      settings,
      'logo',
      settings.logoMediaId
        ? `<img src="/api/media/${encodeURIComponent(settings.logoMediaId)}" alt="" />`
        : '',
    ),
    freeElement(settings, 'storeName', settings.storeName ? escapeHtml(settings.storeName) : ''),
    freeElement(settings, 'brand', item.brand ? escapeHtml(item.brand) : ''),
    freeElement(settings, 'title', escapeHtml(item.title)),
    freeElement(settings, 'attributes', escapeHtml(attributesText(item))),
    freeElement(settings, 'barcode', barcodeContent),
    freeElement(settings, 'codeText', barcode.svg ? escapeHtml(barcode.displayValue) : ''),
    freeElement(settings, 'sku', item.sku ? `SKU ${escapeHtml(item.sku)}` : ''),
    freeElement(settings, 'stock', `موجودی ${fa(item.quantity)}`),
    freeElement(settings, 'date', fa(new Date().toLocaleDateString('en-GB'))),
    freeElement(settings, 'price', escapeHtml(priceText(item, settings))),
    freeElement(settings, 'sellerCodes', escapeHtml(sellerCodesText(item))),
  ]
    .filter(Boolean)
    .join('');
}

/** Inner HTML of a single label — no outer sizing, the grid cell provides that. */
export function buildLabelHtml(item: LabelVariantRow, settings: LabelSettings): string {
  if (settings.freeLayout) return buildFreeLabelHtml(item, settings);
  const { fields } = settings;
  const code = resolveLabelCode(item, settings.codeSource);
  const barcode = renderBarcodeSvg(code, {
    symbology: settings.symbology,
    height: 40,
    moduleWidth: 1.4,
    showText: false,
  });

  const header = [
    fields.logo && settings.logoMediaId
      ? `<img class="lb-logo" src="/api/media/${encodeURIComponent(settings.logoMediaId)}" alt="" />`
      : '',
    fields.storeName && settings.storeName ? `<span>${escapeHtml(settings.storeName)}</span>` : '',
    fields.brand && item.brand ? `<span class="lb-brand">${escapeHtml(item.brand)}</span>` : '',
  ]
    .filter(Boolean)
    .join('');

  const meta = [
    fields.sku && item.sku ? `<span>SKU ${escapeHtml(item.sku)}</span>` : '',
    fields.stock ? `<span>موجودی ${fa(item.quantity)}</span>` : '',
    fields.date ? `<span>${fa(new Date().toLocaleDateString('en-GB'))}</span>` : '',
  ]
    .filter(Boolean)
    .join('');

  const barcodeBlock = !fields.barcode
    ? ''
    : barcode.svg
      ? `<div class="lb-code">
        <div class="lb-bars">${barcode.svg}</div>
        ${fields.codeText ? `<div class="lb-num">${escapeHtml(barcode.displayValue)}</div>` : ''}
      </div>`
      : `<div class="lb-code lb-code-empty">${escapeHtml(barcode.error ?? 'بدون کد')}</div>`;

  return [
    row('lb-head', header),
    fields.title ? row('lb-title', escapeHtml(item.title)) : '',
    fields.attributes ? row('lb-attrs', escapeHtml(attributesText(item))) : '',
    barcodeBlock,
    row('lb-meta', meta),
    fields.price ? row('lb-price', escapeHtml(priceText(item, settings))) : '',
    fields.sellerCodes ? row('lb-sellers', escapeHtml(sellerCodesText(item))) : '',
  ]
    .filter(Boolean)
    .join('');
}

/**
 * Everything is expressed in millimetres — including type sizes — so what the
 * preview shows at 1:1 is exactly what leaves the printer, whatever its DPI.
 */
export function buildLabelCss(settings: LabelSettings): string {
  const { layout, fontScale } = settings;
  const size = (mm: number) => `${(mm * fontScale).toFixed(2)}mm`;
  const border = settings.showBorder ? '0.25mm solid #111' : '0.25mm solid transparent';
  const guides = settings.showCutGuides ? '0.2mm dashed #b9b9b9' : 'none';

  return `
    .lb-sheet {
      display: grid;
      grid-template-columns: repeat(${layout.columns}, ${layout.widthMm}mm);
      grid-auto-rows: ${layout.heightMm}mm;
      column-gap: ${layout.gapXMm}mm;
      row-gap: ${layout.gapYMm}mm;
      justify-content: start;
      direction: rtl;
    }
    .lb {
      width: ${layout.widthMm}mm;
      height: ${layout.heightMm}mm;
      box-sizing: border-box;
      border: ${border};
      outline: ${guides === 'none' ? 'none' : guides};
      border-radius: ${settings.showBorder ? '1mm' : '0'};
      padding: ${Math.max(0.8, layout.heightMm * 0.05).toFixed(2)}mm ${Math.max(1, layout.widthMm * 0.04).toFixed(2)}mm;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      justify-content: space-between;
      gap: ${Math.max(0.3, layout.heightMm * 0.02).toFixed(2)}mm;
      overflow: hidden;
      background: #fff;
      color: #000;
      font-family: Tahoma, Vazirmatn, IRANSansX, IRANSans, sans-serif;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .lb-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1mm;
      font-size: ${size(1.9)};
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #1c1c1c;
      white-space: nowrap;
      overflow: hidden;
    }
    .lb-brand { color: #555; font-weight: 600; }
    .lb-title {
      font-size: ${size(2.5)};
      font-weight: 800;
      line-height: 1.25;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .lb-attrs {
      font-size: ${size(2)};
      color: #333;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .lb-code {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 0.4mm;
    }
    .lb-bars {
      width: 100%;
      height: ${settings.barcodeHeightMm}mm;
      display: block;
    }
    .lb-bars svg { display: block; width: 100%; height: 100%; }
    .lb-num {
      font-family: monospace;
      font-size: ${size(2.2)};
      font-weight: 700;
      letter-spacing: 0.06em;
      direction: ltr;
      line-height: 1;
    }
    .lb-code-empty {
      font-size: ${size(2)};
      color: #b42318;
      text-align: center;
      border: 0.25mm dashed #b42318;
      border-radius: 1mm;
      padding: 1mm;
    }
    .lb-meta {
      display: flex;
      justify-content: space-between;
      gap: 1mm;
      font-size: ${size(1.85)};
      color: #444;
      direction: rtl;
      white-space: nowrap;
      overflow: hidden;
    }
    .lb-meta span { direction: ltr; unicode-bidi: isolate; }
    .lb-price {
      font-size: ${size(2.7)};
      font-weight: 900;
      text-align: center;
      border-top: 0.2mm solid #ddd;
      padding-top: 0.5mm;
    }
    .lb-sellers {
      font-size: ${size(1.7)};
      color: #444;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .lb-logo {
      height: ${size(4.2)};
      width: auto;
      max-width: 30%;
      object-fit: contain;
      flex: 0 0 auto;
    }
    /* Free composition mode. Each data-label-element is a true independent
       print block, so the same saved coordinates are used in preview and PDF. */
    .lb.lb-free {
      position: relative;
      display: block;
      padding: 0;
      gap: 0;
    }
    .lb.lb-free .lb-el {
      position: absolute;
      box-sizing: border-box;
      right: var(--lb-x);
      top: var(--lb-y);
      width: var(--lb-w);
      height: var(--lb-h);
      z-index: var(--lb-z);
      overflow: hidden;
      direction: rtl;
      line-height: 1.25;
      overflow-wrap: anywhere;
    }
    .lb.lb-free .lb-el-logo { display: flex; align-items: center; justify-content: center; }
    .lb.lb-free .lb-el-logo img { width: 100%; height: 100%; object-fit: contain; display: block; }
    .lb.lb-free .lb-el-storeName { font-size: calc(${size(1.9)} * var(--lb-font-scale)); font-weight: 700; white-space: nowrap; }
    .lb.lb-free .lb-el-brand { font-size: calc(${size(1.9)} * var(--lb-font-scale)); color: #555; font-weight: 600; white-space: nowrap; }
    .lb.lb-free .lb-el-title { font-size: calc(${size(2.5)} * var(--lb-font-scale)); font-weight: 800; }
    .lb.lb-free .lb-el-attributes { font-size: calc(${size(2)} * var(--lb-font-scale)); color: #333; white-space: nowrap; text-overflow: ellipsis; }
    .lb.lb-free .lb-el-barcode { display: flex; align-items: center; justify-content: center; }
    .lb.lb-free .lb-el-barcode .lb-bars { width: 100%; height: 100%; display: block; }
    .lb.lb-free .lb-el-barcode .lb-bars svg { display: block; width: 100%; height: 100%; }
    .lb.lb-free .lb-el-codeText { font-family: monospace; font-size: calc(${size(2.2)} * var(--lb-font-scale)); font-weight: 700; letter-spacing: .06em; direction: ltr; }
    .lb.lb-free .lb-el-sku,
    .lb.lb-free .lb-el-stock,
    .lb.lb-free .lb-el-date { font-size: calc(${size(1.85)} * var(--lb-font-scale)); color: #444; white-space: nowrap; }
    .lb.lb-free .lb-el-price { font-size: calc(${size(2.7)} * var(--lb-font-scale)); font-weight: 900; display: flex; align-items: center; justify-content: center; border-top: .2mm solid #ddd; }
    .lb.lb-free .lb-el-sellerCodes { font-size: calc(${size(1.7)} * var(--lb-font-scale)); color: #444; white-space: nowrap; text-overflow: ellipsis; }
    .lb.lb-free .lb-code-empty { font-size: calc(${size(2)} * var(--lb-font-scale)); color: #b42318; text-align: center; border: .25mm dashed #b42318; border-radius: 1mm; padding: 1mm; }
    ${/* Theme rules come last so a design can override any base declaration. */ ''}
    ${buildThemeCss(settings)}
  `;
}

/** `@page` rules that make the printer's paper match the chosen label stock. */
export function buildPageCss(settings: LabelSettings): string {
  const { layout } = settings;
  if (layout.mode === 'sheet') {
    const width = layout.pageWidthMm ?? 210;
    const height = layout.pageHeightMm ?? 297;
    return `@page { size: ${width}mm ${height}mm; margin: ${layout.marginYMm}mm ${layout.marginXMm}mm; }`;
  }

  const pageWidth = layout.columns * layout.widthMm + (layout.columns - 1) * layout.gapXMm;
  return `@page { size: ${pageWidth}mm ${layout.heightMm}mm; margin: 0; }`;
}

/** Expand the queue into one entry per copy, in queue order. */
export function expandQueue(queue: LabelQueueItem[]): LabelVariantRow[] {
  const out: LabelVariantRow[] = [];
  queue.forEach(({ item, copies }) => {
    for (let i = 0; i < Math.max(1, copies); i += 1) out.push(item);
  });
  return out;
}

export function buildSheetHtml(items: LabelVariantRow[], settings: LabelSettings): string {
  const cells = items
    .map(
      (item) =>
        `<div class="lb${settings.freeLayout ? ' lb-free' : ''}">${buildLabelHtml(item, settings)}</div>`,
    )
    .join('');
  return `<div class="lb-sheet">${cells}</div>`;
}

/** Complete standalone document, written into the hidden print iframe. */
export function buildPrintDocument(items: LabelVariantRow[], settings: LabelSettings): string {
  return `<!doctype html>
<html dir="rtl" lang="fa">
<head>
<meta charset="utf-8">
<title>چاپ لیبل</title>
<style>
  ${buildPageCss(settings)}
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  html, body { margin: 0; padding: 0; background: #fff; }
  ${buildLabelCss(settings)}
</style>
</head>
<body>${buildSheetHtml(items, settings)}</body>
</html>`;
}
