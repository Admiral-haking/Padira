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

import { FIELD_LABELS } from '../label-presets';
import type { LabelFieldKey, LabelSettings } from '../labels-types';

type Props = {
  settings: LabelSettings;
  updateSettings: (patch: Partial<LabelSettings>) => void;
  toggleField: (key: LabelFieldKey, value: boolean) => void;
};

/** Which blocks a product label prints, plus the store name and price shown. */
export default function LabelContentFields({ settings, updateSettings, toggleField }: Props) {
  const visibleCount = Object.values(settings.fields).filter(Boolean).length;

  return (
    <>
      <Box
        sx={{
          mt: 0.5,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          columnGap: 1,
        }}
      >
        {(Object.keys(FIELD_LABELS) as LabelFieldKey[]).map((key) => (
          <FormControlLabel
            key={key}
            control={
              <Checkbox
                size="small"
                checked={settings.fields[key]}
                onChange={(event) => toggleField(key, event.target.checked)}
              />
            }
            label={<Typography variant="body2">{FIELD_LABELS[key]}</Typography>}
          />
        ))}
      </Box>
      {visibleCount === 0 && (
        <Typography variant="caption" color="warning.main">
          همهٔ بخش‌ها خاموش‌اند؛ لیبل‌ها خالی چاپ می‌شوند.
        </Typography>
      )}

      <Stack spacing={1.5} sx={{ mt: 1 }}>
        <TextField
          size="small"
          fullWidth
          label="نام فروشگاه روی لیبل"
          value={settings.storeName}
          onChange={(event) => updateSettings({ storeName: event.target.value })}
        />
        <TextField
          select
          size="small"
          fullWidth
          label="قیمت"
          value={settings.priceMode}
          onChange={(event) =>
            updateSettings({ priceMode: event.target.value as LabelSettings['priceMode'] })
          }
        >
          <MenuItem value="final">قیمت نهایی (با تخفیف)</MenuItem>
          <MenuItem value="base">قیمت پایه</MenuItem>
        </TextField>
        <Box>
          <Typography variant="caption" color="text.secondary">
            اندازهٔ نوشته‌ها: {Math.round(settings.fontScale * 100).toLocaleString('fa-IR')}٪
          </Typography>
          <Slider
            size="small"
            min={0.7}
            max={1.6}
            step={0.05}
            value={settings.fontScale}
            onChange={(_, value) => updateSettings({ fontScale: value as number })}
          />
        </Box>
        <Stack direction="row" spacing={2}>
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={settings.showBorder}
                onChange={(event) => updateSettings({ showBorder: event.target.checked })}
              />
            }
            label={<Typography variant="body2">کادر دور لیبل</Typography>}
          />
          <FormControlLabel
            control={
              <Checkbox
                size="small"
                checked={settings.showCutGuides}
                onChange={(event) => updateSettings({ showCutGuides: event.target.checked })}
              />
            }
            label={<Typography variant="body2">خط برش</Typography>}
          />
        </Stack>
      </Stack>
    </>
  );
}
