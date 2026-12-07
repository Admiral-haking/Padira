'use client';
import { useEffect, useState, type FormEvent } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { EditableLocation, locationTypes, sizes, emptyForm } from './wms-simple-location-dialog';

import type { useWmsSimpleLocationDialogController } from './wms-simple-location-dialog.wms-simple-location-dialog-controller';
type Model = ReturnType<typeof useWmsSimpleLocationDialogController>;
export function renderWmsSimpleLocationDialog(model: Model) {
  const {
    open,
    location,
    defaultWarehouseCode,
    onClose,
    onSaved,
    form,
    setForm,
    size,
    setSize,
    saving,
    setSaving,
    error,
    setError,
    change,
    chooseSize,
    submit,
  } = model;
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <Stack component="form" onSubmit={submit}>
        <DialogTitle>{location ? 'ویرایش جای کالا' : 'یک جای جدید بساز'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            <Typography color="text.secondary">
              فقط بگویید این جای کالا کجاست و چه اندازه‌ای دارد.
            </Typography>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField
              select
              label="این محل برای چیست؟"
              value={form.type}
              onChange={(event) => change('type', event.target.value)}
              fullWidth
            >
              {locationTypes.map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="راهرو"
                  helperText="مثلاً A"
                  value={form.aisleCode}
                  onChange={(event) => change('aisleCode', event.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="قفسه"
                  helperText="مثلاً قفسه ۱"
                  value={form.rackCode}
                  onChange={(event) => change('rackCode', event.target.value)}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="طبقه"
                  helperText="مثلاً ۲"
                  value={form.tierCode}
                  onChange={(event) => change('tierCode', event.target.value)}
                  fullWidth
                />
              </Grid>
            </Grid>
            <Stack spacing={1}>
              <Typography fontWeight={800}>اندازه این محل</Typography>
              <ToggleButtonGroup
                value={size}
                exclusive
                onChange={(_, value) => value && chooseSize(value)}
                fullWidth
              >
                {Object.entries(sizes).map(([value, item]) => (
                  <ToggleButton key={value} value={value}>
                    {item.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Stack>
            <Grid container spacing={1.5}>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="فاصله از سمت چپ"
                  type="number"
                  helperText="به متر"
                  value={form.x}
                  onChange={(event) => change('x', Number(event.target.value))}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="فاصله از ورودی"
                  type="number"
                  helperText="به متر"
                  value={form.z}
                  onChange={(event) => change('z', Number(event.target.value))}
                  fullWidth
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField
                  label="ارتفاع از زمین"
                  type="number"
                  helperText="به متر"
                  value={form.y}
                  onChange={(event) => change('y', Number(event.target.value))}
                  fullWidth
                />
              </Grid>
            </Grid>
            <TextField
              label="چند کالا جا می‌شود؟"
              type="number"
              value={form.maxUnits}
              onChange={(event) => change('maxUnits', Number(event.target.value))}
              fullWidth
            />
            <Accordion
              disableGutters
              elevation={0}
              sx={{ border: '1px solid', borderColor: 'divider' }}
            >
              <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                <Typography fontWeight={800}>تنظیمات پیشرفته</Typography>
              </AccordionSummary>
              <AccordionDetails>
                <Grid container spacing={1.5}>
                  {(
                    [
                      ['warehouseCode', 'کد سالن'],
                      ['zoneCode', 'بخش'],
                      ['bayCode', 'ستون'],
                      ['binCode', 'کد دستی'],
                    ] as const
                  ).map(([key, label]) => (
                    <Grid key={key} size={{ xs: 12, sm: 6 }}>
                      <TextField
                        label={label}
                        value={form[key]}
                        onChange={(event) => change(key, event.target.value)}
                        fullWidth
                      />
                    </Grid>
                  ))}
                  {(
                    [
                      ['width', 'عرض دقیق'],
                      ['height', 'ارتفاع دقیق'],
                      ['depth', 'عمق دقیق'],
                      ['rotationY', 'زاویه چرخش'],
                      ['maxWeightKg', 'حداکثر وزن'],
                    ] as const
                  ).map(([key, label]) => (
                    <Grid key={key} size={{ xs: 6, sm: 3 }}>
                      <TextField
                        label={label}
                        type="number"
                        value={form[key]}
                        onChange={(event) => change(key, Number(event.target.value))}
                        fullWidth
                      />
                    </Grid>
                  ))}
                </Grid>
              </AccordionDetails>
            </Accordion>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={onClose} disabled={saving}>
            بی‌خیال
          </Button>
          <Button type="submit" variant="contained" disabled={saving}>
            ذخیره کن
          </Button>
        </DialogActions>
      </Stack>
    </Dialog>
  );
}
