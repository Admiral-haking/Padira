'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';

import { buildLabelCss, buildSheetHtml } from '../label-markup';
import { labelPageGeometry } from '../label-sheet-geometry';
import type { LabelElementKey, LabelSettings, LabelVariantRow } from '../labels-types';

const MM_TO_PX = 96 / 25.4;
/** One page is enough to judge the design; more just slows the editor down. */
const MAX_PREVIEW_LABELS = 24;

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

  return (
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={800}>
            پیش‌نمایش زنده
          </Typography>
          <Typography variant="caption" color="text.secondary">
            دقیقاً همان چیزی که چاپ می‌شود — {layout.widthMm}×{layout.heightMm} میلی‌متر
            {geometry.paged
              ? ` روی برگهٔ ${geometry.pageWidthMm}×${geometry.pageHeightMm} میلی‌متر`
              : ''}
            {settings.freeLayout ? ' · برای جابه‌جایی هر بخش آن را با ماوس بکشید.' : ''}
          </Typography>
        </Box>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={zoom}
          onChange={(_, value) => value != null && setZoom(value)}
        >
          <ToggleButton value="fit">اندازهٔ کادر</ToggleButton>
          <ToggleButton value={1}>۱:۱</ToggleButton>
          <ToggleButton value={1.5}>۱۵۰٪</ToggleButton>
          <ToggleButton value={2}>۲۰۰٪</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <Box
        ref={containerRef}
        sx={{
          bgcolor: 'grey.100',
          borderRadius: 2,
          p: 1.5,
          overflowX: 'auto',
          overflowY: 'visible',
          backgroundImage:
            'linear-gradient(45deg, rgba(0,0,0,.03) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.03) 75%), linear-gradient(45deg, rgba(0,0,0,.03) 25%, transparent 25%, transparent 75%, rgba(0,0,0,.03) 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 8px 8px',
        }}
      >
        {preview.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
            هنوز کالایی به صف چاپ اضافه نشده است.
          </Typography>
        ) : (
          // The scaled page is transform-only, so the wrapper carries the real
          // box size — otherwise a zoomed-out preview leaves a page of dead space.
          <Box
            sx={{
              width: pageWidthPx * scale,
              height: pageHeightPx * scale,
              '& [data-label-element]': settings.freeLayout
                ? {
                    cursor: dragging ? 'grabbing' : 'grab',
                    outline: '0.2mm dashed transparent',
                    '&:hover': { outlineColor: 'rgba(25,118,210,.75)' },
                  }
                : undefined,
            }}
          >
            <style>{css}</style>
            <Box
              sx={{
                width: pageWidthPx,
                height: pageHeightPx,
                boxSizing: 'border-box',
                bgcolor: geometry.paged ? '#fff' : 'transparent',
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
            </Box>
          </Box>
        )}
      </Box>

      {!geometry.fits && (
        <Alert severity="warning" variant="outlined" sx={{ mt: 1.5 }}>
          <Typography variant="caption">
            چیدمان ({geometry.gridWidthMm}×{geometry.gridHeightMm} میلی‌متر) با حاشیه‌ها از برگهٔ{' '}
            {geometry.pageWidthMm}×{geometry.pageHeightMm} میلی‌متر بزرگ‌تر است؛ اندازهٔ لیبل،
            فاصله‌ها یا حاشیه‌ها را کم کنید.
          </Typography>
        </Alert>
      )}

      {items.length > MAX_PREVIEW_LABELS && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          {MAX_PREVIEW_LABELS} لیبل اول نمایش داده شده؛ در چاپ هر {items.length} لیبل خروجی می‌گیرد.
        </Typography>
      )}
    </Paper>
  );
}
