// One entry point for every barcode the label studio can print. Each symbology
// contributes only its module string; layout, quiet zones and the
// human-readable line are handled here so all barcodes come out visually
// consistent on a label.

import { code128bModules } from '@/wms/lib/code128';
import { code39Modules, normalizeCode39 } from './code39';
import { ean13Modules, normalizeEan13 } from './ean13';

export type BarcodeSymbology = 'auto' | 'code128' | 'ean13' | 'code39';

export const SYMBOLOGY_LABELS: Record<BarcodeSymbology, string> = {
  auto: 'خودکار (تشخیص از روی کد)',
  code128: 'Code 128 — پیشنهادی',
  ean13: 'EAN-13 — بارکد خرده‌فروشی',
  code39: 'Code 39 — اسکنرهای قدیمی',
};

export type BarcodeRenderOptions = {
  symbology?: BarcodeSymbology;
  /** Bar height in px. */
  height?: number;
  /** Width of one module in px; the whole symbol scales from this. */
  moduleWidth?: number;
  /** Render the digits under the bars. */
  showText?: boolean;
  fontSize?: number;
  color?: string;
};

export type BarcodeRenderResult = {
  /** Empty when the value cannot be encoded — check `error` in that case. */
  svg: string;
  /** What the human-readable line shows (EAN-13 gains its check digit here). */
  displayValue: string;
  symbology: Exclude<BarcodeSymbology, 'auto'>;
  error?: string;
};

/** A 12/13-digit value is a GTIN in practice; everything else goes to Code128. */
export function pickSymbology(value: string): Exclude<BarcodeSymbology, 'auto'> {
  return normalizeEan13(value) ? 'ean13' : 'code128';
}

function escapeXml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

function svgWrap(width: number, height: number, color: string, body: string) {
  // preserveAspectRatio="none" lets a label stretch the symbol to its column
  // width; every module stretches by the same factor so the ratios scanners
  // rely on are preserved.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${round(width)} ${round(height)}" preserveAspectRatio="none" width="100%" height="100%" fill="${color}" shape-rendering="crispEdges">${body}</svg>`;
}

function renderLinear(
  modules: string,
  text: string,
  options: Required<
    Pick<BarcodeRenderOptions, 'height' | 'moduleWidth' | 'showText' | 'fontSize' | 'color'>
  >,
) {
  const { height, moduleWidth, showText, fontSize, color } = options;
  const quiet = moduleWidth * 10;
  const width = modules.length * moduleWidth + quiet * 2;
  const textHeight = showText ? fontSize * 1.35 : 0;
  const rects: string[] = [];

  let run = 0;
  for (let i = 0; i <= modules.length; i += 1) {
    if (modules[i] === '1') {
      run += 1;
      continue;
    }
    if (run > 0) {
      rects.push(
        `<rect x="${round(quiet + (i - run) * moduleWidth)}" y="0" width="${round(run * moduleWidth)}" height="${round(height)}" />`,
      );
      run = 0;
    }
  }

  const label = showText
    ? `<text x="${round(width / 2)}" y="${round(height + fontSize)}" font-family="monospace" font-size="${fontSize}" letter-spacing="${round(fontSize * 0.12)}" text-anchor="middle">${escapeXml(text)}</text>`
    : '';

  return svgWrap(width, height + textHeight, color, rects.join('') + label);
}

function renderEan13(
  value: string,
  options: Required<
    Pick<BarcodeRenderOptions, 'height' | 'moduleWidth' | 'showText' | 'fontSize' | 'color'>
  >,
): BarcodeRenderResult {
  const encoded = ean13Modules(value);
  const code = normalizeEan13(value);
  if (!encoded || !code) {
    return {
      svg: '',
      displayValue: value,
      symbology: 'ean13',
      error: 'EAN-13 باید ۱۲ یا ۱۳ رقم با رقم کنترلی معتبر باشد.',
    };
  }

  const { height, moduleWidth, showText, fontSize, color } = options;
  const quietLeft = moduleWidth * 11;
  const quietRight = moduleWidth * 7;
  const width = quietLeft + encoded.modules.length * moduleWidth + quietRight;
  // Guards stay longer than the data bars even when the caller draws the digits
  // itself — that overhang is the visual signature staff read an EAN-13 by.
  const guardDrop = showText ? fontSize * 0.95 : height * 0.07;
  const guards = new Set(encoded.guards);
  const rects: string[] = [];

  for (let i = 0; i < encoded.modules.length; i += 1) {
    if (encoded.modules[i] !== '1') continue;
    rects.push(
      `<rect x="${round(quietLeft + i * moduleWidth)}" y="0" width="${round(moduleWidth)}" height="${round(height + (guards.has(i) ? guardDrop : 0))}" />`,
    );
  }

  let label = '';
  if (showText) {
    const baseline = round(height + guardDrop * 0.92);
    const digit = (text: string, centerModule: number) =>
      `<text x="${round(quietLeft + centerModule * moduleWidth)}" y="${baseline}" font-family="monospace" font-size="${fontSize}" text-anchor="middle">${text}</text>`;
    const parts = [
      `<text x="${round(quietLeft * 0.45)}" y="${baseline}" font-family="monospace" font-size="${fontSize}" text-anchor="middle">${code[0]}</text>`,
    ];
    for (let i = 0; i < 6; i += 1) parts.push(digit(code[i + 1], 3 + i * 7 + 3.5));
    for (let i = 0; i < 6; i += 1) parts.push(digit(code[i + 7], 50 + i * 7 + 3.5));
    label = parts.join('');
  }

  return {
    svg: svgWrap(
      width,
      height + guardDrop + (showText ? fontSize * 0.35 : 0),
      color,
      rects.join('') + label,
    ),
    displayValue: code,
    symbology: 'ean13',
  };
}

/** Render `value` as an inline SVG string, ready to drop into a label cell. */
export function renderBarcodeSvg(
  value: string,
  options: BarcodeRenderOptions = {},
): BarcodeRenderResult {
  const raw = (value ?? '').trim();
  const requested = options.symbology ?? 'auto';
  const symbology = requested === 'auto' ? pickSymbology(raw) : requested;
  const resolved = {
    height: options.height ?? 44,
    moduleWidth: options.moduleWidth ?? 1.4,
    showText: options.showText ?? true,
    fontSize: options.fontSize ?? 10,
    color: options.color ?? '#000000',
  };

  if (!raw) {
    return { svg: '', displayValue: '', symbology, error: 'کدی برای این قلم ثبت نشده است.' };
  }

  if (symbology === 'ean13') return renderEan13(raw, resolved);

  if (symbology === 'code39') {
    const clean = normalizeCode39(raw);
    const modules = code39Modules(raw);
    if (!modules) {
      return {
        svg: '',
        displayValue: raw,
        symbology,
        error: 'Code 39 فقط حروف بزرگ انگلیسی، رقم و - . $ / + % را می‌پذیرد.',
      };
    }
    return { svg: renderLinear(modules, clean, resolved), displayValue: clean, symbology };
  }

  const modules = code128bModules(raw);
  if (!modules) {
    return {
      svg: '',
      displayValue: raw,
      symbology: 'code128',
      error: 'این کد کاراکتر قابل کدگذاری ندارد.',
    };
  }
  return { svg: renderLinear(modules, raw, resolved), displayValue: raw, symbology: 'code128' };
}

export { normalizeEan13, ean13CheckDigit } from './ean13';
export { normalizeCode39 } from './code39';
