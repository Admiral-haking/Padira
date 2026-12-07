import { describe, expect, it } from 'vitest';

import { renderBarcodeSvg, pickSymbology } from '@/lib/barcode';
import { code39Modules, normalizeCode39 } from '@/lib/barcode/code39';
import { ean13CheckDigit, ean13Modules, normalizeEan13 } from '@/lib/barcode/ean13';
import { code128bModules } from '@/wms/lib/code128';
import {
  buildPageCss,
  buildLabelHtml,
  labelCodeIssue,
  resolveLabelCode,
} from '@/views/admin/labels/label-markup';
import { DEFAULT_LABEL_SETTINGS, LABEL_PRESETS } from '@/views/admin/labels/label-presets';
import { clampBarcodeHeightMm, maxBarcodeHeightMm } from '@/views/admin/labels/label-constraints';
import { labelPageGeometry } from '@/views/admin/labels/label-sheet-geometry';
import {
  DEFAULT_ORDER_LABEL_SETTINGS,
  ORDER_LABEL_PRESETS,
} from '@/views/admin/labels/label-presets';
import { buildOrderLabelHtml, buildOrderPageCss } from '@/views/admin/labels/order-label-markup';
import type { LabelVariantRow } from '@/views/admin/labels/labels-types';

describe('EAN-13', () => {
  it('computes the GS1 check digit', () => {
    expect(ean13CheckDigit('590123412345')).toBe(7);
    expect(ean13CheckDigit('400638133393')).toBe(1);
  });

  it('completes a 12-digit value and validates a 13-digit one', () => {
    expect(normalizeEan13('590123412345')).toBe('5901234123457');
    expect(normalizeEan13('5901234123457')).toBe('5901234123457');
    expect(normalizeEan13('5901234123450')).toBeNull();
    expect(normalizeEan13('12345')).toBeNull();
  });

  it('emits a 95-module symbol with the standard guard bars', () => {
    const encoded = ean13Modules('5901234123457');
    expect(encoded).not.toBeNull();
    expect(encoded!.modules).toHaveLength(95);
    expect(encoded!.modules.startsWith('101')).toBe(true);
    expect(encoded!.modules.endsWith('101')).toBe(true);
    expect(encoded!.modules.slice(45, 50)).toBe('01010');
    // 3 left + 5 centre + 3 right guard modules get the taller bars.
    expect(encoded!.guards).toHaveLength(11);
  });
});

/** Reverse the Code 39 encoding so the test proves round-trip fidelity. */
function decodeCode39(modules: string): string {
  const runs: { value: string; length: number }[] = [];
  let current = modules[0];
  let length = 0;
  for (const bit of modules) {
    if (bit === current) length += 1;
    else {
      runs.push({ value: current, length });
      current = bit;
      length = 1;
    }
  }
  runs.push({ value: current, length });

  // 9 elements per character plus one narrow inter-character space.
  const widths = runs.map((run) => (run.length >= 3 ? 'w' : 'n')).join('');
  const chars: string[] = [];
  for (let i = 0; i + 9 <= widths.length; i += 10) chars.push(widths.slice(i, i + 9));
  return chars.join('|');
}

describe('Code 39', () => {
  it('drops characters outside the symbology and uppercases the rest', () => {
    expect(normalizeCode39('ab-12ک')).toBe('AB-12');
  });

  it('wraps the payload in start/stop characters', () => {
    const modules = code39Modules('A1');
    const decoded = decodeCode39(modules).split('|');
    expect(decoded).toHaveLength(4);
    expect(decoded[0]).toBe('nwnnwnwnn'); // '*'
    expect(decoded[1]).toBe('wnnnnwnnw'); // 'A'
    expect(decoded[2]).toBe('wnnwnnnnw'); // '1'
    expect(decoded[3]).toBe('nwnnwnwnn'); // '*'
  });

  it('returns nothing when no character survives normalisation', () => {
    expect(code39Modules('کالا')).toBe('');
  });
});

describe('Code 128B', () => {
  it('emits start, data, check and the 13-module stop pattern', () => {
    const modules = code128bModules('A');
    expect(modules).toHaveLength(11 * 3 + 13);
    expect(modules.startsWith('11010010000')).toBe(true);
    expect(modules.endsWith('1100011101011')).toBe(true);
  });

  it('grows by one 11-module symbol per character', () => {
    expect(code128bModules('AB').length - code128bModules('A').length).toBe(11);
  });
});

describe('renderBarcodeSvg', () => {
  it('auto-selects EAN-13 for a valid GTIN and Code128 otherwise', () => {
    expect(pickSymbology('5901234123457')).toBe('ean13');
    expect(pickSymbology('SKU-9931')).toBe('code128');
  });

  it('renders scalable SVG carrying the human-readable value', () => {
    const result = renderBarcodeSvg('5901234123457', { symbology: 'ean13' });
    expect(result.svg).toContain('<svg');
    expect(result.svg).toContain('preserveAspectRatio="none"');
    expect(result.displayValue).toBe('5901234123457');
    expect(result.error).toBeUndefined();
  });

  it('explains why a value cannot be encoded instead of printing a blank label', () => {
    expect(renderBarcodeSvg('12345', { symbology: 'ean13' }).error).toContain('EAN-13');
    expect(renderBarcodeSvg('', {}).error).toBeTruthy();
    expect(renderBarcodeSvg('کالا', { symbology: 'code39' }).svg).toBe('');
  });
});

const row: LabelVariantRow = {
  productId: 'p1',
  variantId: 'v1',
  title: 'کالای نمونه',
  slug: 'sample',
  sku: 'SKU-1',
  barcode: '5901234123457',
  active: true,
  productStatus: 'active',
  attributes: [],
  price: 100_000,
  finalPrice: 90_000,
  quantity: 4,
  sellerCodes: [{ service: 'digikala', code: 'DGK-77', serviceVariantId: '998877' }],
};

describe('label code source', () => {
  it('reads each code from where it actually lives', () => {
    expect(resolveLabelCode(row, 'barcode')).toBe('5901234123457');
    expect(resolveLabelCode(row, 'sku')).toBe('SKU-1');
    expect(resolveLabelCode(row, 'digikala')).toBe('DGK-77');
    expect(resolveLabelCode(row, 'snapp')).toBe('');
  });
});

describe('print geometry', () => {
  it('sizes a roll page to exactly one label row so a label printer feeds correctly', () => {
    const css = buildPageCss({ ...DEFAULT_LABEL_SETTINGS });
    expect(css).toContain('size: 50mm 30mm');
    expect(css).toContain('margin: 0');
  });

  it('widens the roll page for multi-across stock', () => {
    const preset = LABEL_PRESETS.find((entry) => entry.id === '50x30x2')!;
    const css = buildPageCss({ ...DEFAULT_LABEL_SETTINGS, layout: preset.layout });
    // two 50mm labels plus the 2mm gap between them
    expect(css).toContain('size: 102mm 30mm');
  });

  it('keeps A4 sheets at page size with the sticker margins', () => {
    const preset = LABEL_PRESETS.find((entry) => entry.id === 'a4-3x8')!;
    const css = buildPageCss({ ...DEFAULT_LABEL_SETTINGS, layout: preset.layout });
    expect(css).toContain('size: 210mm 297mm');
    expect(css).toContain('margin: 0.5mm 0mm');
  });
});

describe('order label settings', () => {
  it('uses the physical sheet page and margins for A4 presets', () => {
    const preset = ORDER_LABEL_PRESETS.find((entry) => entry.id === 'order-a4-2')!;
    const css = buildOrderPageCss({ ...DEFAULT_ORDER_LABEL_SETTINGS, layout: preset.layout });
    expect(css).toContain('size: 210mm 297mm');
    expect(css).toContain('margin: 4.5mm 5mm');
  });

  it('applies content switches to the exact preview and print markup', () => {
    const order = {
      orderId: 'o1',
      number: '1001',
      createdAt: '2026-01-01T00:00:00.000Z',
      recipient: { name: 'گیرنده', phone: '09120000000', postalCode: '123', address: 'نشانی' },
      lines: [{ title: 'کالا', sku: 'SKU-1', qty: 1, lineTotal: 1000 }],
      itemCount: 1,
      subtotal: 1000,
      discountTotal: 0,
      shippingTotal: 0,
      grandTotal: 1000,
      payOnDelivery: false,
    } as any;
    const settings = {
      ...DEFAULT_ORDER_LABEL_SETTINGS,
      footerNote: '',
      fields: Object.fromEntries(
        Object.keys(DEFAULT_ORDER_LABEL_SETTINGS.fields).map((key) => [key, false]),
      ) as typeof DEFAULT_ORDER_LABEL_SETTINGS.fields,
    };
    const html = buildOrderLabelHtml(order, { storeName: 'فروشگاه', phone: '021' }, settings);
    expect(html).not.toContain('09120000000');
    expect(html).not.toContain('کد پستی');
    expect(html).not.toContain('SKU-1');
    expect(html).not.toContain('ol-items');
    expect(html).not.toContain('ol-totals');
    expect(html).not.toContain('ol-barcode');
    expect(html).not.toContain('ol-from');
  });
});

describe('label section switches', () => {
  it('drops the barcode block from the printed markup when the section is off', () => {
    const settings = {
      ...DEFAULT_LABEL_SETTINGS,
      fields: { ...DEFAULT_LABEL_SETTINGS.fields, barcode: false },
    };
    const html = buildLabelHtml(row, settings);
    expect(html).not.toContain('lb-code');
    expect(html).not.toContain('<svg');
  });

  it('still prints the barcode when the section is on', () => {
    const html = buildLabelHtml(row, DEFAULT_LABEL_SETTINGS);
    expect(html).toContain('lb-code');
    expect(html).toContain('<svg');
  });

  it('does not warn about unencodable codes once the barcode is switched off', () => {
    const off = {
      ...DEFAULT_LABEL_SETTINGS,
      codeSource: 'snapp' as const,
      fields: { ...DEFAULT_LABEL_SETTINGS.fields, barcode: false },
    };
    expect(labelCodeIssue(row, off)).toBeNull();
    expect(
      labelCodeIssue(row, {
        ...off,
        fields: { ...off.fields, barcode: true },
      }),
    ).toContain('کدی');
  });

  it('hides the barcode in free composition through the same switch', () => {
    const shared = { ...DEFAULT_LABEL_SETTINGS, freeLayout: true };
    const on = buildLabelHtml(row, shared);
    const off = buildLabelHtml(row, {
      ...shared,
      fields: { ...shared.fields, barcode: false },
    });
    expect(on).toContain('data-label-element="barcode"');
    expect(off).not.toContain('data-label-element="barcode"');
  });
});

describe('barcode height bounds', () => {
  it('never lets the barcode exceed the label it sits on', () => {
    const small = { ...DEFAULT_LABEL_SETTINGS.layout, heightMm: 25 };
    expect(maxBarcodeHeightMm(small)).toBe(15);
    expect(clampBarcodeHeightMm(small, 40)).toBe(15);
    expect(clampBarcodeHeightMm(small, 1)).toBe(4);
  });

  it('falls back to a printable default for a corrupt stored value', () => {
    expect(clampBarcodeHeightMm(DEFAULT_LABEL_SETTINGS.layout, Number.NaN)).toBe(10);
  });
});

describe('preview page geometry', () => {
  it('shows the real sheet, margins included, for sticker stock', () => {
    const preset = LABEL_PRESETS.find((entry) => entry.id === 'a4-4x10')!;
    const geometry = labelPageGeometry(preset.layout, 40);
    expect(geometry.paged).toBe(true);
    expect(geometry.pageWidthMm).toBe(210);
    expect(geometry.pageHeightMm).toBe(297);
    // 4 × 48mm + 3 × 2mm gaps
    expect(geometry.gridWidthMm).toBe(198);
    expect(geometry.fits).toBe(true);
  });

  it('reports an overflow instead of silently cropping the sheet', () => {
    const preset = LABEL_PRESETS.find((entry) => entry.id === 'a4-4x10')!;
    const geometry = labelPageGeometry({ ...preset.layout, gapXMm: 12 }, 40);
    expect(geometry.fits).toBe(false);
  });

  it('treats a roll page as one row of labels', () => {
    const preset = LABEL_PRESETS.find((entry) => entry.id === '50x30x2')!;
    const geometry = labelPageGeometry(preset.layout, 4);
    expect(geometry.paged).toBe(false);
    // Two labels across, two rows previewed: 2 × 50mm + one 2mm gap.
    expect(geometry.pageWidthMm).toBe(102);
    expect(geometry.pageHeightMm).toBe(60);
    expect(geometry.fits).toBe(true);
  });
});
