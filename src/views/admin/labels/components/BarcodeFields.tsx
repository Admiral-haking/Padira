'use client';

import { Box, MenuItem, Slider, Stack, TextField, Typography } from '@mui/material';

import { SYMBOLOGY_LABELS, type BarcodeSymbology } from '@/lib/barcode';
import { CODE_SOURCE_LABELS } from '../label-presets';
import { MIN_BARCODE_HEIGHT_MM, maxBarcodeHeightMm } from '../label-constraints';
import type { LabelCodeSource, LabelSettings } from '../labels-types';

type Props = {
  settings: LabelSettings;
  updateSettings: (patch: Partial<LabelSettings>) => void;
};

/** Which code is encoded, how, and how tall the bars print. */
export default function BarcodeFields({ settings, updateSettings }: Props) {
  const maxHeight = Math.max(MIN_BARCODE_HEIGHT_MM + 1, maxBarcodeHeightMm(settings.layout));
  const height = Math.min(settings.barcodeHeightMm, maxHeight);

  return (
    <Stack spacing={1.5}>
      <TextField
        select
        size="small"
        fullWidth
        label="کدی که روی لیبل چاپ می‌شود"
        value={settings.codeSource}
        onChange={(event) => updateSettings({ codeSource: event.target.value as LabelCodeSource })}
      >
        {Object.entries(CODE_SOURCE_LABELS).map(([value, title]) => (
          <MenuItem key={value} value={value}>
            {title}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size="small"
        fullWidth
        label="استاندارد بارکد"
        value={settings.symbology}
        onChange={(event) => updateSettings({ symbology: event.target.value as BarcodeSymbology })}
      >
        {Object.entries(SYMBOLOGY_LABELS).map(([value, title]) => (
          <MenuItem key={value} value={value}>
            {title}
          </MenuItem>
        ))}
      </TextField>
      <Box>
        <Typography variant="caption" color="text.secondary">
          ارتفاع بارکد: {height.toLocaleString('fa-IR')} میلی‌متر
        </Typography>
        <Slider
          size="small"
          min={MIN_BARCODE_HEIGHT_MM}
          max={maxHeight}
          step={0.5}
          value={height}
          onChange={(_, value) => updateSettings({ barcodeHeightMm: value as number })}
        />
        <Typography variant="caption" color="text.secondary">
          بیشینه با توجه به ارتفاع لیبل {maxHeight.toLocaleString('fa-IR')} میلی‌متر است.
        </Typography>
      </Box>
    </Stack>
  );
}
