'use client';

import { Box, Button, Divider, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import RestartAltRounded from '@mui/icons-material/RestartAltRounded';

import BarcodeFields from './BarcodeFields';
import FreeLayoutEditor from './FreeLayoutEditor';
import LabelContentFields from './LabelContentFields';
import LayoutFields from './LayoutFields';
import { THEME_LABELS, type LabelTheme } from '../label-themes';
import { CUSTOM_PRESET_ID, LABEL_PRESETS } from '../label-presets';
import type {
  LabelElementKey,
  LabelElementLayout,
  LabelFieldKey,
  LabelLayout,
  LabelSettings,
} from '../labels-types';

type Props = {
  settings: LabelSettings;
  applyPreset: (presetId: string) => void;
  updateSettings: (patch: Partial<LabelSettings>) => void;
  updateLayout: (patch: Partial<LabelLayout>) => void;
  setLayoutMode: (mode: LabelLayout['mode']) => void;
  toggleField: (key: LabelFieldKey, value: boolean) => void;
  setFreeLayout: (value: boolean) => void;
  updateElementLayout: (key: LabelElementKey, patch: Partial<LabelElementLayout>) => void;
  resetElementLayouts: () => void;
  resetSettings: () => void;
};

function SectionTitle({ children }: { children: string }) {
  return (
    <Typography variant="overline" color="text.secondary" fontWeight={800}>
      {children}
    </Typography>
  );
}

export default function LabelSettingsPanel({
  settings,
  applyPreset,
  updateSettings,
  updateLayout,
  setLayoutMode,
  toggleField,
  setFreeLayout,
  updateElementLayout,
  resetElementLayouts,
  resetSettings,
}: Props) {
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
              تنظیمات چاپ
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
          <SectionTitle>اندازهٔ لیبل و لیبل‌زن</SectionTitle>
          <TextField
            select
            size="small"
            fullWidth
            label="اندازهٔ آماده"
            value={settings.presetId}
            onChange={(event) => applyPreset(event.target.value)}
            sx={{ mt: 1 }}
          >
            {LABEL_PRESETS.map((preset) => (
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
          <TextField
            select
            size="small"
            fullWidth
            label="طرح لیبل"
            value={settings.theme}
            onChange={(event) => updateSettings({ theme: event.target.value as LabelTheme })}
            sx={{ mt: 1.5 }}
          >
            {Object.entries(THEME_LABELS).map(([value, title]) => (
              <MenuItem key={value} value={value}>
                {title}
              </MenuItem>
            ))}
          </TextField>
          <Box sx={{ mt: 1.5 }}>
            <LayoutFields
              layout={settings.layout}
              updateLayout={updateLayout}
              setMode={setLayoutMode}
            />
          </Box>
        </Box>

        <FreeLayoutEditor
          settings={settings}
          setFreeLayout={setFreeLayout}
          updateElementLayout={updateElementLayout}
          resetElementLayouts={resetElementLayouts}
        />

        <Divider />

        <Box>
          <SectionTitle>بارکد</SectionTitle>
          <Box sx={{ mt: 1 }}>
            <BarcodeFields settings={settings} updateSettings={updateSettings} />
          </Box>
        </Box>

        <Divider />

        <Box>
          <SectionTitle>محتوای لیبل</SectionTitle>
          <LabelContentFields
            settings={settings}
            updateSettings={updateSettings}
            toggleField={toggleField}
          />
        </Box>
      </Stack>
    </Paper>
  );
}
