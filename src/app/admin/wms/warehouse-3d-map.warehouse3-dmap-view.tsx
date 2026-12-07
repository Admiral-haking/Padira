'use client';
import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, Typography } from '@mui/material';
import { ThreeDRotationRounded } from '@mui/icons-material';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import WmsBinActions from './wms-bin-actions';
import WmsLabelPrintButton from './wms-label-print';
import {
  WarehouseMapContent,
  WarehouseMapBin,
  WarehouseMapResponse,
  numberFormatter,
  readPalette,
  fillColor,
  structureColor,
  makeLabel,
  disposeScene,
  addBox,
  LEGEND,
} from './warehouse-3d-map';

import type { useWarehouse3DMapController } from './warehouse-3d-map.warehouse3-dmap-controller';

type Model = ReturnType<typeof useWarehouse3DMapController>;

export function renderWarehouse3DMap(model: Model) {
  const {
    hostRef,
    resetViewRef,
    map,
    setMap,
    selectedBin,
    setSelectedBin,
    loading,
    setLoading,
    error,
    setError,
    loadMap,
  } = model;
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        sx={{ p: 2 }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <ThreeDRotationRounded color="primary" />
          <Box>
            <Typography variant="h6" fontWeight={900}>
              نقشه سه‌بعدی انبار
            </Typography>
            <Typography color="text.secondary" variant="body2">
              راهرو، قفسه، طبقه و محتویات هر مکان از روی مکان‌های تعریف‌شده نمایش داده می‌شود.
            </Typography>
          </Box>
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button onClick={() => resetViewRef.current?.()} disabled={loading || map?.empty}>
            بازنشانی نما
          </Button>
          <Button onClick={loadMap} disabled={loading}>
            بروزرسانی نقشه
          </Button>
        </Stack>
      </Stack>
      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ px: 2, pb: 1 }}>
        {LEGEND.map((entry) => (
          <Stack key={entry.label} direction="row" spacing={0.75} alignItems="center">
            <Box sx={{ width: 14, height: 14, borderRadius: 0.5, bgcolor: entry.color }} />
            <Typography variant="caption" color="text.secondary">
              {entry.label}
            </Typography>
          </Stack>
        ))}
      </Stack>
      {loading && <LinearProgress />}
      {error && (
        <Box sx={{ px: 2, pb: 2 }}>
          <Alert severity="error">{error}</Alert>
        </Box>
      )}
      {map?.empty && !loading && (
        <Box sx={{ px: 2, pb: 2 }}>
          <Alert severity="info">
            هنوز مکانی برای این انبار تعریف نشده است. از تب «طراحی چیدمان» راهرو و قفسه بسازید تا
            نقشه نمایش داده شود.
          </Alert>
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 340px' } }}>
        <Box
          ref={hostRef}
          sx={{
            height: { xs: 440, md: 680 },
            minHeight: 380,
            bgcolor: '#07111f',
            '& canvas': { display: 'block', width: '100%', height: '100%' },
          }}
        />
        <Box sx={{ p: 2, borderInlineStart: { lg: '1px solid' }, borderColor: 'divider' }}>
          {selectedBin ? (
            <Stack spacing={1.25}>
              <Typography variant="overline" color="text.secondary">
                مکان انتخاب‌شده
              </Typography>
              <Typography variant="h5" fontWeight={900}>
                {selectedBin.binCode}
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap">
                <Chip label={`زون ${selectedBin.zoneCode}`} size="small" />
                <Chip label={`راهرو ${selectedBin.aisleCode}`} size="small" />
                <Chip label={`قفسه ${selectedBin.rackCode}`} size="small" />
                <Chip label={`طبقه ${selectedBin.tierCode}`} size="small" />
              </Stack>
              <WmsLabelPrintButton
                items={[
                  {
                    code: selectedBin.binCode,
                    title: `${selectedBin.zoneCode}/${selectedBin.aisleCode}`,
                    sub: `قفسه ${selectedBin.rackCode}`,
                  },
                  ...selectedBin.contents
                    .filter((c) => c.barcode)
                    .map((c) => ({ code: c.barcode as string, title: c.title, sub: c.sku })),
                ]}
                label="چاپ برچسب مکان و کالا"
              />
              <Typography>موجودی: {numberFormatter.format(selectedBin.quantity)}</Typography>
              <Typography>ظرفیت: {numberFormatter.format(selectedBin.capacity)}</Typography>
              <Typography>پُری: {Math.round(selectedBin.fillRate * 100)}٪</Typography>
              <Typography variant="subtitle2" fontWeight={900} mt={1}>
                محتویات داخل مکان
              </Typography>
              {selectedBin.contents.length ? (
                selectedBin.contents.map((item, index) => (
                  <Paper key={`${item.sku}-${index}`} variant="outlined" sx={{ p: 1 }}>
                    <Typography fontWeight={800}>
                      {item.title || item.sku || item.barcode || 'کالای بدون نام'}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      SKU: {item.sku || '-'} / بارکد: {item.barcode || '-'}
                    </Typography>
                    <Typography color="text.secondary" variant="body2">
                      Lot: {item.lotNo || '-'} / Serial: {item.serialNo || '-'}
                    </Typography>
                    <Typography variant="body2">
                      وضعیت: {item.status} / تعداد: {numberFormatter.format(item.quantity)} / رزرو:{' '}
                      {numberFormatter.format(item.reservedQuantity)}
                    </Typography>
                  </Paper>
                ))
              ) : (
                <Typography color="text.secondary">برای این مکان موجودی ثبت نشده است.</Typography>
              )}
              <Typography variant="subtitle2" fontWeight={900} mt={1}>
                عملیات روی این مکان
              </Typography>
              <WmsBinActions
                binCode={selectedBin.binCode}
                defaultBarcode={selectedBin.contents[0]?.barcode}
                onDone={loadMap}
              />
            </Stack>
          ) : (
            <Typography color="text.secondary">
              برای دیدن محتویات، روی یک طبقه یا مکعب موجودی کلیک کنید.
            </Typography>
          )}
        </Box>
      </Box>
    </Paper>
  );
}
