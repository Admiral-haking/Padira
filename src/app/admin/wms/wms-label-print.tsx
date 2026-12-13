'use client';

import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import { code128bSvg } from '@/wms/lib/code128';

export type LabelItem = { code: string; title?: string; sub?: string };

/** Open a print window with one barcode label per item (3 columns). */
function printLabels(items: LabelItem[]) {
  const cells = items
    .filter((item) => item.code)
    .map(
      (item) => `
      <div class="label">
        ${code128bSvg(item.code, { height: 44 })}
        <div class="code">${item.code}</div>
        ${item.title ? `<div class="title">${item.title}</div>` : ''}
        ${item.sub ? `<div class="sub">${item.sub}</div>` : ''}
      </div>`,
    )
    .join('');
  const html = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><title>چاپ برچسب</title>
    <style>
      body { font-family: Tahoma, sans-serif; margin: 8px; }
      .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
      .label { border: 1px solid #ccc; border-radius: 6px; padding: 8px; text-align: center; page-break-inside: avoid; }
      .label svg { max-width: 100%; }
      .code { font-family: monospace; font-size: 12px; margin-top: 2px; }
      .title { font-size: 12px; font-weight: 700; margin-top: 4px; }
      .sub { font-size: 11px; color: #555; }
      @media print { .label { border-color: #000; } }
    </style></head><body><div class="grid">${cells}</div>
    <script>window.onload = () => { window.print(); };</script></body></html>`;
  const win = window.open('', '_blank', 'width=900,height=700');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}

export default function WmsLabelPrintButton({
  items,
  label = 'چاپ برچسب',
  size = 'small',
}: {
  items: LabelItem[];
  label?: string;
  size?: 'small' | 'medium' | 'large';
}) {
  return (
    <Button
      size={size === 'small' ? 'sm' : size === 'large' ? 'lg' : 'default'}
      onClick={() => printLabels(items)}
      disabled={!items.some((i) => i.code)}
    >
      <Printer aria-hidden="true" />
      {label}
    </Button>
  );
}
