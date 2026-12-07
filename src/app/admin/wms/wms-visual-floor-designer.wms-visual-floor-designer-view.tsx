'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddBusinessRounded,
  DeleteRounded,
  DoorSlidingRounded,
  GridViewRounded,
  SaveRounded,
  ViewColumnRounded,
  ViewWeekRounded,
  WarehouseRounded,
} from '@mui/icons-material';
import { FloorItem, FLOOR, presets, labels, colors, clamp } from './wms-visual-floor-designer';

import type { useWmsVisualFloorDesignerController } from './wms-visual-floor-designer.wms-visual-floor-designer-controller';

type Model = ReturnType<typeof useWmsVisualFloorDesignerController>;

export function renderWmsVisualFloorDesigner(model: Model) {
  const {
    floorRef,
    dragRef,
    items,
    setItems,
    warehouseCode,
    setWarehouseCode,
    zoneCode,
    setZoneCode,
    updateSelectedZone,
    planImage,
    planOpacity,
    setPlanOpacity,
    loadPlanImage,
    analyzing,
    analyzeImagesFromFiles,
    selectedId,
    setSelectedId,
    loading,
    setLoading,
    saving,
    setSaving,
    error,
    setError,
    selected,
    load,
    patchItem,
    create,
    pointerDown,
    pointerMove,
    pointerUp,
    updateSelected,
    saveSelected,
    removeSelected,
  } = model;
  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
        >
          <Stack spacing={0.5}>
            <Typography variant="h6" fontWeight={900}>
              طراحی گرافیکی انبار
            </Typography>
            <Typography color="text.secondary" variant="body2">
              یک جزء بساز، روی پلان بکش و رها کن؛ هر جزء مستقل ذخیره می‌شود. جابه‌جایی روی گرید
              می‌چسبد (با Shift آزاد)، و کلید Delete جزء انتخاب‌شده را حذف می‌کند.
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <TextField
              label="سالن فعال"
              value={warehouseCode}
              onChange={(event) => setWarehouseCode(event.target.value)}
              size="small"
              sx={{ minWidth: 140 }}
            />
            <TextField
              label="بخش جدید"
              helperText="اجزای بعدی در این بخش ساخته می‌شوند"
              value={zoneCode}
              onChange={(event) => setZoneCode(event.target.value.toUpperCase())}
              size="small"
              sx={{ minWidth: 120 }}
            />
          </Stack>
        </Stack>
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction="row" spacing={1} sx={{ overflowX: 'auto', pb: 0.5 }}>
          {presets.map((preset) => (
            <Button
              key={preset.type}
              variant="outlined"
              startIcon={preset.icon}
              onClick={() => void create(preset.type, preset.size)}
              disabled={saving}
              sx={{ flexShrink: 0 }}
            >
              {preset.label}
            </Button>
          ))}
        </Stack>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ flexWrap: 'wrap' }}>
          <Button
            component="label"
            variant="text"
            startIcon={<AddBusinessRounded />}
            sx={{ flexShrink: 0 }}
          >
            بارگذاری عکس پلان
            <input
              hidden
              type="file"
              accept="image/*"
              onChange={(event) => loadPlanImage(event.target.files?.[0] ?? null)}
            />
          </Button>
          <Button
            component="label"
            variant="contained"
            disabled={analyzing}
            startIcon={<AddBusinessRounded />}
            sx={{ flexShrink: 0, fontWeight: 800 }}
          >
            {analyzing ? 'در حال تحلیل…' : 'طراحی با هوش مصنوعی از روی عکس‌ها'}
            <input
              hidden
              type="file"
              accept="image/*"
              multiple
              onChange={(event) => {
                void analyzeImagesFromFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </Button>
          {planImage && (
            <>
              <Button
                color="error"
                variant="text"
                onClick={() => loadPlanImage(null)}
                sx={{ flexShrink: 0 }}
              >
                حذف عکس
              </Button>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 180 }}>
                <Typography variant="caption" color="text.secondary">
                  شفافیت
                </Typography>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={planOpacity}
                  onChange={(event) => setPlanOpacity(Number(event.target.value))}
                  style={{ flex: 1 }}
                />
              </Stack>
            </>
          )}
        </Stack>
      </Stack>
      {loading && <LinearProgress />}
      <Divider />
      <Grid container>
        <Grid size={{ xs: 12, lg: 9 }} sx={{ p: { xs: 1, md: 2 }, bgcolor: 'action.hover' }}>
          <Box
            ref={floorRef}
            onPointerMove={pointerMove}
            onPointerUp={() => void pointerUp()}
            onPointerCancel={() => void pointerUp()}
            sx={{
              position: 'relative',
              width: '100%',
              aspectRatio: `${FLOOR.width} / ${FLOOR.depth}`,
              maxHeight: 620,
              bgcolor: 'background.paper',
              border: '2px solid',
              borderColor: 'divider',
              overflow: 'hidden',
              touchAction: 'none',
              userSelect: 'none',
              backgroundImage:
                'linear-gradient(to right, rgba(127,127,127,.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(127,127,127,.16) 1px, transparent 1px)',
              backgroundSize: `${100 / FLOOR.width}% ${100 / FLOOR.depth}%`,
            }}
          >
            {planImage && (
              <Box
                component="img"
                src={planImage}
                alt="پلان انبار"
                sx={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  opacity: planOpacity,
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            )}
            {items.map((item) => (
              <Box
                key={item._id}
                onPointerDown={(event) => pointerDown(event, item)}
                title={`${labels[item.type] ?? item.type} - ${item.binCode}`}
                sx={{
                  position: 'absolute',
                  // The app runs under a global RTL emotion cache (stylis-plugin-rtl),
                  // which rewrites `left` -> `right`. Using `left` here would mirror the
                  // X axis, so the tile renders on the wrong side and dragging moves
                  // opposite to the cursor. Anchoring with `right` is flipped back to a
                  // physical `left`, keeping placement and drag aligned with the pointer.
                  right: `${((item.position.x + FLOOR.width / 2) / FLOOR.width) * 100}%`,
                  top: `${((item.position.z + FLOOR.depth / 2) / FLOOR.depth) * 100}%`,
                  width: `${Math.max((item.dimensions.width / FLOOR.width) * 100, 1.4)}%`,
                  height: `${Math.max((item.dimensions.depth / FLOOR.depth) * 100, 1.8)}%`,
                  transform: `translate(-50%, -50%) rotate(${item.rotationY ?? 0}deg)`,
                  bgcolor: colors[item.type] ?? '#64748b',
                  color: '#fff',
                  border: '2px solid',
                  borderColor: selectedId === item._id ? '#facc15' : 'rgba(255,255,255,.8)',
                  boxShadow: selectedId === item._id ? '0 0 0 3px rgba(250,204,21,.35)' : 1,
                  display: 'grid',
                  placeItems: 'center',
                  cursor: 'grab',
                  fontSize: 11,
                  fontWeight: 900,
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  '&:active': { cursor: 'grabbing' },
                }}
              >
                <Box component="span" sx={{ lineHeight: 1.1, textAlign: 'center' }}>
                  {labels[item.type] ?? item.type}
                  <Box component="span" sx={{ display: 'block', fontSize: 9, opacity: 0.85 }}>
                    {item.dimensions.width}×{item.dimensions.depth}
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
        </Grid>
        <Grid
          size={{ xs: 12, lg: 3 }}
          sx={{ p: 2, borderInlineStart: { lg: '1px solid' }, borderColor: 'divider' }}
        >
          {selected ? (
            <Stack spacing={1.5}>
              <Stack direction="row" justifyContent="space-between" alignItems="center">
                <Typography fontWeight={900}>جزء انتخاب‌شده</Typography>
                <Chip label={labels[selected.type] ?? selected.type} size="small" />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                با موس جابه‌جا کن یا عددها را تغییر بده.
              </Typography>
              <TextField
                label="بخش (zone)"
                value={selected.zoneCode}
                onChange={(event) => updateSelectedZone(event.target.value)}
                helperText="تغییر بخشِ این جزء و سپس ذخیره"
                fullWidth
              />
              {(
                [
                  ['width', 'عرض'],
                  ['depth', 'عمق'],
                  ['height', 'ارتفاع'],
                ] as const
              ).map(([key, label]) => (
                <TextField
                  key={key}
                  label={`${label} (متر)`}
                  type="number"
                  value={selected.dimensions[key]}
                  onChange={(event) => updateSelected(key, Number(event.target.value))}
                  inputProps={{ step: 0.1, min: 0.05 }}
                  fullWidth
                />
              ))}
              <TextField
                label="ارتفاع از زمین"
                type="number"
                value={selected.position.y}
                onChange={(event) => updateSelected('y', Number(event.target.value))}
                inputProps={{ step: 0.1 }}
                fullWidth
              />
              <TextField
                label="زاویه"
                type="number"
                value={selected.rotationY ?? 0}
                onChange={(event) => updateSelected('rotationY', Number(event.target.value))}
                inputProps={{ step: 5 }}
                fullWidth
              />
              <Stack direction="row" spacing={1}>
                <Button
                  variant="contained"
                  startIcon={<SaveRounded />}
                  onClick={() => void saveSelected()}
                  disabled={saving}
                  fullWidth
                >
                  ذخیره
                </Button>
                <Button
                  color="error"
                  startIcon={<DeleteRounded />}
                  onClick={() => void removeSelected()}
                >
                  حذف
                </Button>
              </Stack>
            </Stack>
          ) : (
            <Stack spacing={1} alignItems="center" sx={{ py: 5, textAlign: 'center' }}>
              <WarehouseRounded color="disabled" sx={{ fontSize: 48 }} />
              <Typography fontWeight={800}>یک جزء را انتخاب کن</Typography>
              <Typography variant="body2" color="text.secondary">
                سپس می‌توانی اندازه و زاویه‌اش را تغییر بدهی.
              </Typography>
            </Stack>
          )}
        </Grid>
      </Grid>
    </Paper>
  );
}
