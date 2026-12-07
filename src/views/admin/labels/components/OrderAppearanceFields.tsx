'use client';

import {
  Box,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Slider,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

import { MIN_BARCODE_HEIGHT_MM, maxBarcodeHeightMm } from '../label-constraints';
import type { OrderLabelSettings } from '../labels-types';

type Props = {
  settings: OrderLabelSettings;
  updateSettings: (patch: Partial<OrderLabelSettings>) => void;
};

const ACCENTS = [
  { value: '#C2410C', label: 'نارنجی سوخته (پیش‌فرض)' },
  { value: '#111827', label: 'مشکی' },
  { value: '#0F766E', label: 'سبز دریایی' },
  { value: '#1D4ED8', label: 'آبی' },
  { value: '#9D174D', label: 'زرشکی' },
];

/** Colour, density and the footer note of the parcel label. */
export default function OrderAppearanceFields({ settings, updateSettings }: Props) {
  const maxBarcodeHeight = Math.max(MIN_BARCODE_HEIGHT_MM + 1, maxBarcodeHeightMm(settings.layout));
  const barcodeHeight = Math.min(settings.barcodeHeightMm, maxBarcodeHeight);

  return (
    <Stack spacing={1.5} sx={{ mt: 1 }}>
      <TextField
        select
        size="small"
        fullWidth
        label="رنگ تأکید"
        value={settings.accentColor}
        onChange={(event) => updateSettings({ accentColor: event.target.value })}
      >
        {ACCENTS.map((accent) => (
          <MenuItem key={accent.value} value={accent.value}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Box
                sx={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  bgcolor: accent.value,
                  border: 1,
                  borderColor: 'divider',
                }}
              />
              <Typography variant="body2">{accent.label}</Typography>
            </Stack>
          </MenuItem>
        ))}
      </TextField>

      <Box>
        <Typography variant="caption" color="text.secondary">
          حداکثر اقلام روی بارنامه: {settings.maxItems.toLocaleString('fa-IR')}
        </Typography>
        <Slider
          size="small"
          min={1}
          max={25}
          step={1}
          value={settings.maxItems}
          onChange={(_, value) => updateSettings({ maxItems: value as number })}
        />
      </Box>

      <Box>
        <Typography variant="caption" color="text.secondary">
          اندازهٔ نوشته‌ها: {Math.round(settings.fontScale * 100).toLocaleString('fa-IR')}٪
        </Typography>
        <Slider
          size="small"
          min={0.7}
          max={1.5}
          step={0.05}
          value={settings.fontScale}
          onChange={(_, value) => updateSettings({ fontScale: value as number })}
        />
      </Box>

      <Box>
        <Typography variant="caption" color="text.secondary">
          ارتفاع بارکد: {barcodeHeight.toLocaleString('fa-IR')} میلی‌متر
        </Typography>
        <Slider
          size="small"
          min={MIN_BARCODE_HEIGHT_MM}
          max={maxBarcodeHeight}
          step={0.5}
          value={barcodeHeight}
          onChange={(_, value) => updateSettings({ barcodeHeightMm: value as number })}
        />
      </Box>

      <TextField
        size="small"
        fullWidth
        label="یادداشت پایین بارنامه"
        value={settings.footerNote}
        onChange={(event) => updateSettings({ footerNote: event.target.value })}
        placeholder="مثلاً شرایط مرجوعی یا تشکر"
      />

      <FormControlLabel
        control={
          <Checkbox
            size="small"
            checked={settings.showBorder}
            onChange={(event) => updateSettings({ showBorder: event.target.checked })}
          />
        }
        label={<Typography variant="body2">کادر دور بارنامه</Typography>}
      />
    </Stack>
  );
}
