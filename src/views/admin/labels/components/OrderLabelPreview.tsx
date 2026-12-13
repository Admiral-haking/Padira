'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { buildOrderLabelCss, buildOrderSheetHtml } from '../order-label-markup';
import { labelPageGeometry } from '../label-sheet-geometry';
import type { LabelSenderInfo, OrderLabelRow, OrderLabelSettings } from '../labels-types';

const MM_TO_PX = 96 / 25.4;
/** Parcel labels are large; a handful is enough to judge the design. */
const MAX_PREVIEW = 4;
/** Upper bound so a 24-up sheet never turns the editor into a rendering test. */
const MAX_SHEET_PREVIEW = 24;
const zoomOptions = [
  { value: 'fit', label: 'اندازهٔ کادر' },
  { value: '0.75', label: '۷۵٪' },
  { value: '1', label: '۱:۱' },
] as const;

type Props = {
  orders: OrderLabelRow[];
  sender: LabelSenderInfo;
  settings: OrderLabelSettings;
};

export default function OrderLabelPreview({ orders, sender, settings }: Props) {
  const [zoom, setZoom] = useState<'fit' | 0.75 | 1>('fit');
  const [scale, setScale] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { layout } = settings;

  const perPage = Math.max(1, layout.columns) * Math.max(1, layout.rows);
  const previewLimit = useMemo(() => {
    if (layout.mode !== 'sheet') return MAX_PREVIEW;
    return Math.min(MAX_SHEET_PREVIEW, Math.max(1, perPage));
  }, [layout.mode, perPage]);

  const preview = useMemo(() => orders.slice(0, previewLimit), [orders, previewLimit]);
  const css = useMemo(() => buildOrderLabelCss(settings), [settings]);
  const html = useMemo(
    () => buildOrderSheetHtml(preview, sender, settings),
    [preview, sender, settings],
  );

  const geometry = useMemo(
    () =>
      labelPageGeometry(
        layout,
        layout.mode === 'sheet' ? Math.max(preview.length, perPage) : preview.length,
      ),
    [layout, preview.length, perPage],
  );
  const widthPx = geometry.pageWidthMm * MM_TO_PX;
  const heightPx = geometry.pageHeightMm * MM_TO_PX;

  useLayoutEffect(() => {
    if (zoom !== 'fit') {
      setScale(zoom);
      return;
    }
    function fit() {
      const available = containerRef.current?.clientWidth ?? 0;
      if (!available || !widthPx) return;
      setScale(Math.min(1, Math.max(0.2, (available - 24) / widthPx)));
    }
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [zoom, widthPx]);

  return (
    <Card className="min-w-0">
      <CardHeader className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="space-y-1">
          <CardTitle>پیش‌نمایش بارنامه</CardTitle>
          <CardDescription>
            {layout.widthMm}×{layout.heightMm} میلی‌متر
            {geometry.paged
              ? ` روی برگهٔ ${geometry.pageWidthMm}×${geometry.pageHeightMm} میلی‌متر — دقیقاً اندازهٔ چاپ`
              : ' — دقیقاً اندازهٔ چاپ'}
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-1 rounded-md bg-muted p-1">
          {zoomOptions.map((option) => {
            const active = String(zoom) === option.value;
            return (
              <Button
                key={option.value}
                size="sm"
                variant={active ? 'default' : 'ghost'}
                aria-pressed={active}
                onClick={() =>
                  setZoom(option.value === 'fit' ? 'fit' : (Number(option.value) as 0.75 | 1))
                }
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent>
        <div
          ref={containerRef}
          dir="rtl"
          className="overflow-x-auto overflow-y-visible rounded-lg bg-muted p-3"
        >
          {preview.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              سفارشی به صف چاپ اضافه نشده است.
            </p>
          ) : (
            <div style={{ width: widthPx * scale, height: heightPx * scale }}>
              <style>{css}</style>
              <div
                style={{
                  width: widthPx,
                  height: heightPx,
                  boxSizing: 'border-box',
                  backgroundColor: geometry.paged ? '#fff' : 'transparent',
                  boxShadow: geometry.paged ? '0 0 0 1px rgba(0,0,0,.12)' : 'none',
                  padding: geometry.paged
                    ? `${geometry.marginYMm * MM_TO_PX}px ${geometry.marginXMm * MM_TO_PX}px`
                    : 0,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top right',
                  overflow: 'visible',
                }}
              >
                <div dangerouslySetInnerHTML={{ __html: html }} />
              </div>
            </div>
          )}
        </div>

        {!geometry.fits ? (
          <Alert className="mt-3 border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
            <span className="text-xs leading-5">
              چیدمان ({geometry.gridWidthMm}×{geometry.gridHeightMm} میلی‌متر) با حاشیه‌ها از برگهٔ{' '}
              {geometry.pageWidthMm}×{geometry.pageHeightMm} میلی‌متر بزرگ‌تر است؛ اندازهٔ لیبل،
              فاصله‌ها یا حاشیه‌ها را کم کنید.
            </span>
          </Alert>
        ) : null}

        {orders.length > preview.length ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {preview.length.toLocaleString('fa-IR')} بارنامهٔ اول نمایش داده شده؛ در چاپ هر{' '}
            {orders.length.toLocaleString('fa-IR')} مورد خروجی می‌گیرد.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
