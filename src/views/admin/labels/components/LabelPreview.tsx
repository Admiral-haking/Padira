'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { buildLabelCss, buildSheetHtml } from '../label-markup';
import { labelPageGeometry } from '../label-sheet-geometry';
import type { LabelElementKey, LabelSettings, LabelVariantRow } from '../labels-types';

const MM_TO_PX = 96 / 25.4;
/** One page is enough to judge the design; more just slows the editor down. */
const MAX_PREVIEW_LABELS = 24;
const zoomOptions = [
  { value: 'fit', label: 'اندازهٔ کادر' },
  { value: '1', label: '۱:۱' },
  { value: '1.5', label: '۱۵۰٪' },
  { value: '2', label: '۲۰۰٪' },
] as const;

type Props = {
  items: LabelVariantRow[];
  settings: LabelSettings;
  updateElementLayout?: (key: LabelElementKey, patch: { x: number; y: number }) => void;
};

export default function LabelPreview({ items, settings, updateElementLayout }: Props) {
  const [zoom, setZoom] = useState<'fit' | 1 | 1.5 | 2>('fit');
  const [scale, setScale] = useState(1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState<LabelElementKey | null>(null);
  const previewId = useId();

  const preview = useMemo(() => items.slice(0, MAX_PREVIEW_LABELS), [items]);
  const css = useMemo(() => buildLabelCss(settings), [settings]);
  const html = useMemo(() => buildSheetHtml(preview, settings), [preview, settings]);

  const geometry = useMemo(
    () =>
      labelPageGeometry(
        settings.layout,
        settings.layout.mode === 'sheet'
          ? Math.max(
              preview.length,
              Math.max(1, settings.layout.columns) * Math.max(1, settings.layout.rows),
            )
          : preview.length,
      ),
    [settings.layout, preview.length],
  );
  const { layout } = settings;
  const pageWidthPx = geometry.pageWidthMm * MM_TO_PX;
  const pageHeightPx = geometry.pageHeightMm * MM_TO_PX;
  const previewClass = `label-preview-${previewId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useLayoutEffect(() => {
    if (zoom !== 'fit') {
      setScale(zoom);
      return;
    }
    function fit() {
      const width = containerRef.current?.clientWidth ?? 0;
      if (!width || !pageWidthPx) return;
      setScale(Math.min(2, Math.max(0.25, (width - 24) / pageWidthPx)));
    }
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [zoom, pageWidthPx]);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || !settings.freeLayout || !updateElementLayout) return;
    let active: LabelElementKey | null = null;
    let label: HTMLElement | null = null;
    const down = (event: PointerEvent) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-label-element]');
      if (!target) return;
      active = target.dataset.labelElement as LabelElementKey;
      label = target.closest<HTMLElement>('.lb');
      if (!label) return;
      target.setPointerCapture?.(event.pointerId);
      setDragging(active);
      event.preventDefault();
    };
    const move = (event: PointerEvent) => {
      if (!active || !label) return;
      const rect = label.getBoundingClientRect();
      const x = Math.max(0, Math.min(100, ((rect.right - event.clientX) / rect.width) * 100));
      const y = Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100));
      updateElementLayout(active, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    };
    const up = () => {
      active = null;
      label = null;
      setDragging(null);
    };
    root.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      root.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [settings.freeLayout, updateElementLayout]);

  const dragStyles = settings.freeLayout
    ? `.${previewClass} [data-label-element] { cursor: ${dragging ? 'grabbing' : 'grab'}; outline: 0.2mm dashed transparent; } .${previewClass} [data-label-element]:hover { outline-color: rgba(25,118,210,.75); }`
    : '';

  return (
    <Card className="min-w-0">
      <CardHeader className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="space-y-1">
          <CardTitle>پیش‌نمایش زنده</CardTitle>
          <CardDescription className="leading-5">
            دقیقاً همان چیزی که چاپ می‌شود — {layout.widthMm}×{layout.heightMm} میلی‌متر
            {geometry.paged
              ? ` روی برگهٔ ${geometry.pageWidthMm}×${geometry.pageHeightMm} میلی‌متر`
              : ''}
            {settings.freeLayout ? ' · برای جابه‌جایی هر بخش آن را با ماوس بکشید.' : ''}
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
                  setZoom(option.value === 'fit' ? 'fit' : (Number(option.value) as 1 | 1.5 | 2))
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
          id={previewId}
          ref={containerRef}
          dir="rtl"
          className={`overflow-x-auto overflow-y-visible rounded-lg bg-muted p-3 ${previewClass}`}
          style={{
            backgroundImage:
              'linear-gradient(45deg, rgba(0,0,0,.03) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.03) 75%), linear-gradient(45deg, rgba(0,0,0,.03) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.03) 75%)',
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0, 8px 8px',
          }}
        >
          {preview.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              هنوز کالایی به صف چاپ اضافه نشده است.
            </p>
          ) : (
            <div style={{ width: pageWidthPx * scale, height: pageHeightPx * scale }}>
              <style>{`${css}\n${dragStyles}`}</style>
              <div
                style={{
                  width: pageWidthPx,
                  height: pageHeightPx,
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

        {items.length > MAX_PREVIEW_LABELS ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {MAX_PREVIEW_LABELS} لیبل اول نمایش داده شده؛ در چاپ هر {items.length} لیبل خروجی می‌گیرد.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
