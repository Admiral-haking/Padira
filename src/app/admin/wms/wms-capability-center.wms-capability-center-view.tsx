'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { AddTaskRounded, HubRounded, RefreshRounded } from '@mui/icons-material';
import WmsBarChart from './wms-bar-chart';
import { Capability, DashboardResponse, labels } from './wms-capability-center';

import type { useWmsCapabilityCenterController } from './wms-capability-center.wms-capability-center-controller';
type Model = ReturnType<typeof useWmsCapabilityCenterController>;
export function renderWmsCapabilityCenter(model: Model) {
  const {
    dashboard,
    setDashboard,
    selectedType,
    setSelectedType,
    note,
    setNote,
    sku,
    setSku,
    barcode,
    setBarcode,
    quantity,
    setQuantity,
    fromBinCode,
    setFromBinCode,
    toBinCode,
    setToBinCode,
    dockCode,
    setDockCode,
    loading,
    setLoading,
    saving,
    setSaving,
    message,
    setMessage,
    types,
    loadDashboard,
    createWorkflow,
  } = model;
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between">
          <Stack direction="row" spacing={1.5} alignItems="center">
            <HubRounded color="primary" />
            <Box>
              <Typography variant="h6" fontWeight={900}>
                مرکز قابلیت‌های کامل WMS
              </Typography>
              <Typography color="text.secondary" variant="body2">
                برای هر قابلیت بزرگ، workflow عملیاتی، وضعیت، مسئول و داده اجرایی ثبت می‌شود.
              </Typography>
            </Box>
          </Stack>
          <Button startIcon={<RefreshRounded />} onClick={loadDashboard} disabled={loading}>
            بروزرسانی
          </Button>
        </Stack>
        {loading && <LinearProgress />}
        {message && <Alert severity={message.type}>{message.text}</Alert>}

        {dashboard?.capabilities?.some((c) => c.open > 0 || c.completed > 0) && (
          <Paper variant="outlined" sx={{ p: 2 }}>
            <WmsBarChart
              title="عملیات‌های باز به تفکیک قابلیت"
              data={[...(dashboard?.capabilities ?? [])]
                .filter((c) => c.open > 0)
                .sort((a, b) => b.open - a.open)
                .slice(0, 8)
                .map((c) => ({ label: labels[c.type] ?? c.type, value: c.open }))}
            />
          </Paper>
        )}

        <Grid container spacing={1.5}>
          {(dashboard?.capabilities ?? []).map((capability) => (
            <Grid key={capability.type} size={{ xs: 12, sm: 6, lg: 3 }}>
              <Paper variant="outlined" sx={{ p: 1.5, height: '100%' }}>
                <Stack spacing={1}>
                  <Typography fontWeight={900}>
                    {labels[capability.type] ?? capability.type}
                  </Typography>
                  <Stack direction="row" spacing={1}>
                    <Chip color="primary" label={`باز: ${capability.open}`} size="small" />
                    <Chip color="success" label={`کامل: ${capability.completed}`} size="small" />
                  </Stack>
                </Stack>
              </Paper>
            </Grid>
          ))}
        </Grid>

        <Grid container spacing={1.5} alignItems="center">
          <Grid size={{ xs: 12, md: 3 }}>
            <TextField
              select
              label="ایجاد عملیات برای قابلیت"
              value={selectedType}
              onChange={(event) => setSelectedType(event.target.value)}
              fullWidth
            >
              {types.map((type) => (
                <MenuItem key={type} value={type}>
                  {labels[type] ?? type}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <TextField
              label="توضیح/هدف عملیات"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <Button
              variant="contained"
              fullWidth
              startIcon={<AddTaskRounded />}
              onClick={createWorkflow}
              disabled={saving}
              sx={{ minHeight: 56 }}
            >
              ایجاد
            </Button>
          </Grid>
        </Grid>
        <Grid container spacing={1.5}>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              label="SKU"
              value={sku}
              onChange={(event) => setSku(event.target.value)}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              label="بارکد"
              value={barcode}
              onChange={(event) => setBarcode(event.target.value)}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 6, md: 1.5 }}>
            <TextField
              label="تعداد"
              type="number"
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              fullWidth
              inputProps={{ min: 0 }}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              label="از مکان"
              value={fromBinCode}
              onChange={(event) => setFromBinCode(event.target.value)}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              label="به مکان"
              value={toBinCode}
              onChange={(event) => setToBinCode(event.target.value)}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2.5 }}>
            <TextField
              label="Dock/Yard"
              value={dockCode}
              onChange={(event) => setDockCode(event.target.value)}
              fullWidth
            />
          </Grid>
        </Grid>
      </Stack>
    </Paper>
  );
}
