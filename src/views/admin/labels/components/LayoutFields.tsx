'use client';

import { Box, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';

import NumberField from './NumberField';
import type { LabelLayout } from '../labels-types';

type Props = {
  layout: LabelLayout;
  updateLayout: (patch: Partial<LabelLayout>) => void;
  setMode: (mode: LabelLayout['mode']) => void;
  /**
   * Parcel labels are pinned to a paper size (A4/A5); product sticker sheets
   * tile the page and let the browser pick it.
   */
  showPageSize?: boolean;
  minWidthMm?: number;
  minHeightMm?: number;
};

function fa(value: number) {
  return value.toLocaleString('fa-IR');
}

/**
 * The single place label geometry is edited — stock (roll/sheet), label size,
 * tiling and sheet margins — so both label editors offer the same controls.
 */
export default function LayoutFields({
  layout,
  updateLayout,
  setMode,
  showPageSize = false,
  minWidthMm = 10,
  minHeightMm = 10,
}: Props) {
  const capacity =
    layout.mode === 'sheet' && layout.rows > 1 ? layout.columns * layout.rows : layout.columns;

  return (
    <Stack spacing={1.5}>
      <ToggleButtonGroup
        size="small"
        exclusive
        fullWidth
        value={layout.mode}
        onChange={(_, value) => value != null && setMode(value)}
      >
        <ToggleButton value="roll">رول (هر لیبل یک صفحه)</ToggleButton>
        <ToggleButton value="sheet">برگه (چند لیبل در صفحه)</ToggleButton>
      </ToggleButtonGroup>

      <Stack direction="row" spacing={1}>
        <NumberField
          label="عرض لیبل"
          value={layout.widthMm}
          onChange={(widthMm) => updateLayout({ widthMm })}
          min={minWidthMm}
        />
        <NumberField
          label="ارتفاع لیبل"
          value={layout.heightMm}
          onChange={(heightMm) => updateLayout({ heightMm })}
          min={minHeightMm}
        />
      </Stack>

      <Stack direction="row" spacing={1}>
        <NumberField
          label="تعداد در عرض"
          value={layout.columns}
          onChange={(columns) => updateLayout({ columns })}
          min={1}
          max={12}
          adornment="ستون"
        />
        <NumberField
          label="فاصلهٔ افقی"
          value={layout.gapXMm}
          onChange={(gapXMm) => updateLayout({ gapXMm })}
          max={50}
          step={0.5}
        />
        <NumberField
          label="فاصلهٔ عمودی"
          value={layout.gapYMm}
          onChange={(gapYMm) => updateLayout({ gapYMm })}
          max={50}
          step={0.5}
        />
      </Stack>

      {layout.mode === 'sheet' && (
        <>
          <Stack direction="row" spacing={1}>
            <NumberField
              label="حاشیهٔ افقی برگه"
              value={layout.marginXMm}
              onChange={(marginXMm) => updateLayout({ marginXMm })}
              max={60}
              step={0.5}
            />
            <NumberField
              label="حاشیهٔ عمودی برگه"
              value={layout.marginYMm}
              onChange={(marginYMm) => updateLayout({ marginYMm })}
              max={60}
              step={0.5}
            />
          </Stack>
          {showPageSize && (
            <Stack direction="row" spacing={1}>
              <NumberField
                label="عرض برگه"
                value={layout.pageWidthMm ?? 210}
                onChange={(pageWidthMm) => updateLayout({ pageWidthMm })}
                min={50}
                max={500}
              />
              <NumberField
                label="ارتفاع برگه"
                value={layout.pageHeightMm ?? 297}
                onChange={(pageHeightMm) => updateLayout({ pageHeightMm })}
                min={50}
                max={500}
              />
            </Stack>
          )}
        </>
      )}

      <Box>
        <Typography variant="caption" color="text.secondary" display="block">
          {layout.mode === 'roll'
            ? 'حالت رول: هر لیبل یک صفحهٔ جدا با همین ابعاد است — همان چیزی که لیبل‌زن حرارتی می‌خواهد.'
            : 'حالت برگه: لیبل‌ها با فاصله‌های بالا روی برگه چیده می‌شوند.'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {layout.columns > 1 ? `${fa(layout.columns)} لیبل در عرض · ` : ''}
          {layout.mode === 'sheet' && layout.rows > 1
            ? `ظرفیت هر برگه ${fa(capacity)} لیبل است.`
            : 'هر ردیف چاپ، یک صفحه است.'}
        </Typography>
      </Box>
    </Stack>
  );
}
