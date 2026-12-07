'use client';

import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';

import LayoutFields from './LayoutFields';
import OrderAppearanceFields from './OrderAppearanceFields';
import { CUSTOM_PRESET_ID, ORDER_FIELD_LABELS, ORDER_LABEL_PRESETS } from '../label-presets';
import type { LabelLayout, OrderLabelFieldKey, OrderLabelSettings } from '../labels-types';

type Props = {
  settings: OrderLabelSettings;
  applyPreset: (presetId: string) => void;
  updateSettings: (patch: Partial<OrderLabelSettings>) => void;
  updateLayout: (patch: Partial<LabelLayout>) => void;
  setLayoutMode: (mode: LabelLayout['mode']) => void;
  toggleField: (key: OrderLabelFieldKey, value: boolean) => void;
  resetSettings: () => void;
};

function SectionTitle({ children }: { children: string }) {
  return (
    <Typography variant="overline" color="text.secondary" fontWeight={800}>
      {children}
    </Typography>
  );
}

export default function OrderSettingsPanel({
  settings,
  applyPreset,
  updateSettings,
  updateLayout,
  setLayoutMode,
  toggleField,
  resetSettings,
}: Props) {
  const visibleFields = Object.values(settings.fields).filter(Boolean).length;

  return (
    <Paper
      elevation={0}
      sx={{
        p: { xs: 1.5, md: 2.5 },
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
        minWidth: 0,
      }}
    >
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
          <Box>
            <Typography variant="subtitle1" fontWeight={900}>
              تنظیمات بارنامه
            </Typography>
            <Typography variant="caption" color="success.main">
              ذخیرهٔ خودکار فعال است
            </Typography>
          </Box>
          <Button
            size="small"
            color="inherit"
            startIcon={<RestartAltRounded />}
            onClick={resetSettings}
          >
            بازنشانی همه
          </Button>
        </Stack>

        <Divider />

        <Box>
          <SectionTitle>اندازهٔ بارنامه</SectionTitle>
          <TextField
            select
            size="small"
            fullWidth
            label="اندازهٔ آماده"
            value={settings.presetId}
            onChange={(event) => applyPreset(event.target.value)}
            sx={{ mt: 1 }}
          >
            {ORDER_LABEL_PRESETS.map((preset) => (
              <MenuItem key={preset.id} value={preset.id}>
                <Stack>
                  <Typography variant="body2">{preset.title}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {preset.hint}
                  </Typography>
                </Stack>
              </MenuItem>
            ))}
            <MenuItem value={CUSTOM_PRESET_ID}>سفارشی (ابعاد دستی)</MenuItem>
          </TextField>
          <Box sx={{ mt: 1.5 }}>
            <LayoutFields
              layout={settings.layout}
              updateLayout={updateLayout}
              setMode={setLayoutMode}
              showPageSize
              minWidthMm={50}
              minHeightMm={50}
            />
          </Box>
        </Box>

        <Divider />

        <Box>
          <SectionTitle>بخش‌های بارنامه</SectionTitle>
          <Typography variant="caption" color="text.secondary">
            {visibleFields.toLocaleString('fa-IR')} بخش از{' '}
            {Object.keys(ORDER_FIELD_LABELS).length.toLocaleString('fa-IR')} بخش چاپ می‌شود.
          </Typography>
          <Box
            sx={{
              mt: 0.5,
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
              columnGap: 1,
            }}
          >
            {(Object.keys(ORDER_FIELD_LABELS) as OrderLabelFieldKey[]).map((key) => (
              <FormControlLabel
                key={key}
                control={
                  <Checkbox
                    size="small"
                    checked={settings.fields[key]}
                    onChange={(event) => toggleField(key, event.target.checked)}
                  />
                }
                label={<Typography variant="body2">{ORDER_FIELD_LABELS[key]}</Typography>}
              />
            ))}
          </Box>
        </Box>

        <Divider />

        <Box>
          <SectionTitle>ظاهر</SectionTitle>
          <OrderAppearanceFields settings={settings} updateSettings={updateSettings} />
        </Box>
      </Stack>
    </Paper>
  );
}
