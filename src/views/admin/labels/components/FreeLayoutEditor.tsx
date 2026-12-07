'use client';

import { useState } from 'react';

import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Slider,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';

import NumberField from './NumberField';
import { DEFAULT_LABEL_ELEMENT_LAYOUTS, LABEL_ELEMENT_LABELS } from '../label-presets';
import type { LabelElementKey, LabelElementLayout, LabelSettings } from '../labels-types';

type Props = {
  settings: LabelSettings;
  setFreeLayout: (value: boolean) => void;
  updateElementLayout: (key: LabelElementKey, patch: Partial<LabelElementLayout>) => void;
  resetElementLayouts: () => void;
};

/** Per-block placement, size and visibility for the free label composition. */
export default function FreeLayoutEditor({
  settings,
  setFreeLayout,
  updateElementLayout,
  resetElementLayouts,
}: Props) {
  const [selected, setSelected] = useState<LabelElementKey>('title');
  const layout = settings.elementLayouts?.[selected] ?? DEFAULT_LABEL_ELEMENT_LAYOUTS[selected];

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        border: 1,
        borderColor: 'divider',
        borderRadius: '10px !important',
        overflow: 'hidden',
      }}
    >
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        <Box>
          <Typography fontWeight={800}>ویرایش لایه‌ای اجزای لیبل</Typography>
          <Typography variant="caption" color="text.secondary">
            جایگاه، ابعاد و نمایش هر بخش در چاپ و پیش‌نمایش یکسان است.
          </Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.5}>
          <FormControlLabel
            control={
              <Switch
                checked={settings.freeLayout}
                onChange={(event) => setFreeLayout(event.target.checked)}
              />
            }
            label="فعال‌سازی جای‌گذاری آزاد اجزا"
          />

          <Stack spacing={0.75} sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
            <Typography variant="caption" fontWeight={800}>
              بخشی را برای ویرایش انتخاب کنید
            </Typography>
            <TextField
              select
              size="small"
              fullWidth
              value={selected}
              onChange={(event) => setSelected(event.target.value as LabelElementKey)}
            >
              {(Object.keys(LABEL_ELEMENT_LABELS) as LabelElementKey[]).map((key) => (
                <MenuItem key={key} value={key}>
                  {LABEL_ELEMENT_LABELS[key]}
                </MenuItem>
              ))}
            </TextField>
            {!settings.fields[selected] && (
              <Typography variant="caption" color="warning.main">
                این بخش در «محتوای لیبل» خاموش است و چاپ نمی‌شود.
              </Typography>
            )}
          </Stack>

          <Stack spacing={0.75} sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
            <Typography variant="caption" fontWeight={800}>
              کنترل اندازهٔ مستقل همهٔ بخش‌ها
            </Typography>
            {(Object.keys(LABEL_ELEMENT_LABELS) as LabelElementKey[]).map((key) => {
              const itemLayout =
                settings.elementLayouts?.[key] ?? DEFAULT_LABEL_ELEMENT_LAYOUTS[key];
              return (
                <Box key={key}>
                  <Typography variant="caption" color="text.secondary">
                    {LABEL_ELEMENT_LABELS[key]}:{' '}
                    {Math.round(itemLayout.fontScale * 100).toLocaleString('fa-IR')}٪
                  </Typography>
                  <Slider
                    size="small"
                    min={0.5}
                    max={2.5}
                    step={0.05}
                    value={itemLayout.fontScale}
                    onChange={(_, value) =>
                      updateElementLayout(key, { fontScale: value as number })
                    }
                  />
                </Box>
              );
            })}
          </Stack>

          {settings.freeLayout && (
            <>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={layout.visible}
                    onChange={(event) =>
                      updateElementLayout(selected, { visible: event.target.checked })
                    }
                  />
                }
                label="نمایش این بخش"
              />
              <Stack direction="row" spacing={1}>
                <NumberField
                  label="فاصله از راست"
                  value={layout.x}
                  onChange={(x) => updateElementLayout(selected, { x })}
                  max={99}
                  adornment="٪"
                />
                <NumberField
                  label="فاصله از بالا"
                  value={layout.y}
                  onChange={(y) => updateElementLayout(selected, { y })}
                  max={99}
                  adornment="٪"
                />
              </Stack>
              <Stack direction="row" spacing={1}>
                <NumberField
                  label="عرض بخش"
                  value={layout.width}
                  onChange={(width) => updateElementLayout(selected, { width })}
                  min={1}
                  max={100}
                  adornment="٪"
                />
                <NumberField
                  label="ارتفاع بخش"
                  value={layout.height}
                  onChange={(height) => updateElementLayout(selected, { height })}
                  min={1}
                  max={100}
                  adornment="٪"
                />
              </Stack>
              <Stack direction="row" spacing={1}>
                <TextField
                  select
                  size="small"
                  fullWidth
                  label="چیدمان متن"
                  value={layout.align}
                  onChange={(event) =>
                    updateElementLayout(selected, {
                      align: event.target.value as LabelElementLayout['align'],
                    })
                  }
                >
                  <MenuItem value="right">راست</MenuItem>
                  <MenuItem value="center">وسط</MenuItem>
                  <MenuItem value="left">چپ</MenuItem>
                </TextField>
                <NumberField
                  label="لایه"
                  value={layout.zIndex}
                  onChange={(zIndex) => updateElementLayout(selected, { zIndex })}
                  max={20}
                  adornment="ترتیب"
                />
              </Stack>
              <Button size="small" color="inherit" onClick={resetElementLayouts}>
                بازنشانی چیدمان همهٔ اجزا
              </Button>
            </>
          )}
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
