'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';

import { buildOrderLabelCss, buildOrderSheetHtml } from '../order-label-markup';
import { labelPageGeometry } from '../label-sheet-geometry';
import type { LabelSenderInfo, OrderLabelRow, OrderLabelSettings } from '../labels-types';

const MM_TO_PX = 96 / 25.4;
/** Parcel labels are large; a handful is enough to judge the design. */
const MAX_PREVIEW = 4;
/** Upper bound so a 24-up sheet never turns the editor into a rendering test. */
const MAX_SHEET_PREVIEW = 24;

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

  // On sheet stock the operator judges a whole page, so preview a full page.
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

  // Overflow is judged against a full sheet, not against the previewed slice.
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
    <Paper
      elevation={0}
      sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
    >
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
        <Box>
          <Typography variant="subtitle1" fontWeight={800}>
            پیش‌نمایش بارنامه
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {layout.widthMm}×{layout.heightMm} میلی‌متر
            {geometry.paged
              ? ` روی برگهٔ ${geometry.pageWidthMm}×${geometry.pageHeightMm} میلی‌متر — دقیقاً اندازهٔ چاپ`
              : ' — دقیقاً اندازهٔ چاپ'}
          </Typography>
        </Box>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={zoom}
          onChange={(_, value) => value != null && setZoom(value)}
        >
          <ToggleButton value="fit">اندازهٔ کادر</ToggleButton>
          <ToggleButton value={0.75}>۷۵٪</ToggleButton>
          <ToggleButton value={1}>۱:۱</ToggleButton>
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
        }}
      >
        {preview.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
            سفارشی به صف چاپ اضافه نشده است.
          </Typography>
        ) : (
          <Box sx={{ width: widthPx * scale, height: heightPx * scale }}>
            <style>{css}</style>
            <Box
              sx={{
                width: widthPx,
                height: heightPx,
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

      {orders.length > preview.length && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          {preview.length.toLocaleString('fa-IR')} بارنامهٔ اول نمایش داده شده؛ در چاپ هر{' '}
          {orders.length.toLocaleString('fa-IR')} مورد خروجی می‌گیرد.
        </Typography>
      )}
    </Paper>
  );
}
