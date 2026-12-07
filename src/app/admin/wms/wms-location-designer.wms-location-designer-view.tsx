'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  TableContainer,
  Alert,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddLocationAltRounded,
  DeleteRounded,
  EditLocationAltRounded,
  RefreshRounded,
  TuneRounded,
  ViewInArRounded,
} from '@mui/icons-material';
import WmsSimpleLocationDialog, { type EditableLocation } from './wms-simple-location-dialog';
import {
  LocationRow,
  LocationResponse,
  numberFormatter,
  locationTypes,
} from './wms-location-designer';

import type { useWmsLocationDesignerController } from './wms-location-designer.wms-location-designer-controller';

type Model = ReturnType<typeof useWmsLocationDesignerController>;

export function renderWmsLocationDesigner(model: Model) {
  const {
    warehouseCode,
    setWarehouseCode,
    zoneCode,
    setZoneCode,
    aisleCode,
    setAisleCode,
    rackPrefix,
    setRackPrefix,
    type,
    setType,
    racks,
    setRacks,
    bays,
    setBays,
    tiers,
    setTiers,
    startX,
    setStartX,
    startZ,
    setStartZ,
    rackSpacing,
    setRackSpacing,
    tierSpacing,
    setTierSpacing,
    width,
    setWidth,
    height,
    setHeight,
    depth,
    setDepth,
    capacity,
    setCapacity,
    q,
    setQ,
    data,
    setData,
    loading,
    setLoading,
    saving,
    setSaving,
    advanced,
    setAdvanced,
    manualOpen,
    setManualOpen,
    editingLocation,
    setEditingLocation,
    message,
    setMessage,
    url,
    load,
    refreshMap,
    afterManualSave,
    submit,
    remove,
  } = model;
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} justifyContent="space-between">
          <Stack spacing={0.5}>
            <Typography variant="h6" fontWeight={900}>
              طراح ساختار سالن، راهرو و قفسه
            </Typography>
            <Typography color="text.secondary" variant="body2">
              برای شروع فقط نام سالن، راهرو، تعداد قفسه‌ها و طبقه‌ها را وارد کنید.
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              startIcon={<AddLocationAltRounded />}
              onClick={() => {
                setEditingLocation(null);
                setManualOpen(true);
              }}
            >
              یک جای جدید
            </Button>
            <Button startIcon={<RefreshRounded />} onClick={load} disabled={loading}>
              بروزرسانی
            </Button>
          </Stack>
        </Stack>
        {message && <Alert severity={message.type}>{message.text}</Alert>}
        <Stack component="form" spacing={1.5} onSubmit={submit}>
          <Grid container spacing={1.5}>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField
                label="نام سالن"
                value={warehouseCode}
                onChange={(event) => setWarehouseCode(event.target.value)}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField
                label="بخش انبار"
                value={zoneCode}
                onChange={(event) => setZoneCode(event.target.value)}
                fullWidth
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField
                label="راهرو"
                value={aisleCode}
                onChange={(event) => setAisleCode(event.target.value)}
                fullWidth
              />
            </Grid>
            {advanced && (
              <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                <TextField
                  label="پیشوند قفسه"
                  value={rackPrefix}
                  onChange={(event) => setRackPrefix(event.target.value)}
                  fullWidth
                />
              </Grid>
            )}
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField
                select
                label="نوع مکان"
                value={type}
                onChange={(event) => setType(event.target.value)}
                fullWidth
              >
                {locationTypes.map((item) => (
                  <MenuItem key={item.value} value={item.value}>
                    {item.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField
                label="چند کالا در هر خانه؟"
                type="number"
                value={capacity}
                onChange={(event) => setCapacity(Number(event.target.value))}
                fullWidth
              />
            </Grid>
            {[
              ['تعداد قفسه', racks, setRacks],
              ['تعداد ستون/Bay', bays, setBays],
              ['تعداد طبقه', tiers, setTiers],
              ['شروع X', startX, setStartX],
              ['شروع Z', startZ, setStartZ],
              ['فاصله قفسه', rackSpacing, setRackSpacing],
              ['فاصله طبقه', tierSpacing, setTierSpacing],
              ['عرض خانه', width, setWidth],
              ['ارتفاع خانه', height, setHeight],
              ['عمق خانه', depth, setDepth],
            ]
              .filter(([label]) => advanced || ['تعداد قفسه', 'تعداد طبقه'].includes(String(label)))
              .map(([label, value, setter]) => (
                <Grid key={String(label)} size={{ xs: 6, sm: 4, md: 2 }}>
                  <TextField
                    label={String(label)}
                    type="number"
                    value={value as number}
                    onChange={(event) =>
                      (setter as (next: number) => void)(Number(event.target.value))
                    }
                    fullWidth
                  />
                </Grid>
              ))}
            <Grid size={{ xs: 12, md: 2 }}>
              <Button
                type="button"
                startIcon={<TuneRounded />}
                onClick={() => setAdvanced((value) => !value)}
                fullWidth
                sx={{ minHeight: 56 }}
              >
                {advanced ? 'بستن تنظیمات دقیق' : 'تنظیمات دقیق'}
              </Button>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Button
                type="submit"
                variant="contained"
                startIcon={<ViewInArRounded />}
                disabled={saving}
                fullWidth
                sx={{ minHeight: 56 }}
              >
                ساخت سریع
              </Button>
            </Grid>
          </Grid>
        </Stack>
        <TextField
          label="پیدا کردن یک جای انبار"
          value={q}
          onChange={(event) => setQ(event.target.value)}
          fullWidth
        />
      </Stack>
      {loading && <LinearProgress />}
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>نام مکان</TableCell>
              <TableCell>جای آن</TableCell>
              <TableCell>نوع</TableCell>
              <TableCell>جای دقیق (متر)</TableCell>
              <TableCell>اندازه</TableCell>
              <TableCell>ظرفیت</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {(data?.items ?? []).map((item) => (
              <TableRow key={item._id} hover>
                <TableCell>
                  <Typography fontWeight={800}>{item.binCode}</Typography>
                  <Typography color="text.secondary" variant="body2">
                    {item.warehouseCode}
                  </Typography>
                </TableCell>
                <TableCell>
                  {item.zoneCode} / {item.aisleCode} / {item.rackCode} / {item.bayCode} /{' '}
                  {item.tierCode}
                </TableCell>
                <TableCell>
                  <Chip
                    label={
                      locationTypes.find((typeItem) => typeItem.value === item.type)?.label ??
                      item.type
                    }
                    size="small"
                  />
                </TableCell>
                <TableCell>
                  {numberFormatter.format(item.position.x)}،{' '}
                  {numberFormatter.format(item.position.y)}،{' '}
                  {numberFormatter.format(item.position.z)}
                </TableCell>
                <TableCell>
                  {item.dimensions.width} × {item.dimensions.height} × {item.dimensions.depth}
                </TableCell>
                <TableCell>{numberFormatter.format(item.capacity?.maxUnits ?? 0)}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                    <Button
                      size="small"
                      startIcon={<EditLocationAltRounded />}
                      onClick={() => {
                        setEditingLocation(item);
                        setManualOpen(true);
                      }}
                    >
                      ویرایش
                    </Button>
                    <Button
                      color="error"
                      size="small"
                      startIcon={<DeleteRounded />}
                      onClick={() => void remove(item._id)}
                    >
                      حذف
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <WmsSimpleLocationDialog
        open={manualOpen}
        location={editingLocation}
        defaultWarehouseCode={warehouseCode}
        onClose={() => setManualOpen(false)}
        onSaved={afterManualSave}
      />
    </Paper>
  );
}
