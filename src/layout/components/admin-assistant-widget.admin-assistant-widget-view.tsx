'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Box,
  Button,
  Divider,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  CloseRounded,
  DragIndicatorRounded,
  Inventory2Rounded,
  QrCodeScannerRounded,
  ReceiptLongRounded,
  SearchRounded,
  SmartToyRounded,
  TrackChangesRounded,
  TroubleshootRounded,
} from '@mui/icons-material';
import { visibleAdminMenu } from './admin-menu';
import {
  STORAGE_KEY,
  BUTTON_SIZE,
  PANEL_GAP,
  PANEL_WIDTH,
  defaultPosition,
  defaultPanelSize,
  quickLinks,
  Point,
  sanitizePoint,
  getBottomInset,
  clampPosition,
} from './admin-assistant-widget';

import type { useAdminAssistantWidgetController } from './admin-assistant-widget.admin-assistant-widget-controller';

type Model = ReturnType<typeof useAdminAssistantWidgetController>;

export function renderAdminAssistantWidget(model: Model) {
  const {
    pathname,
    open,
    setOpen,
    query,
    setQuery,
    position,
    setPosition,
    viewport,
    setViewport,
    panelSize,
    setPanelSize,
    panelRef,
    positionRef,
    suppressClickUntilRef,
    dragRef,
    filteredMenu,
    isInteractiveTarget,
    startDrag,
    toggleOpen,
    openBarcode,
    panelAlignRight,
    bottomInset,
    belowSpace,
    aboveSpace,
    panelBelow,
    panelMaxHeight,
    panelTop,
    panelLeft,
    panelRight,
  } = model;
  return (
    <Box
      data-admin-assistant-anchor
      style={{
        left: position.x,
        top: position.y,
      }}
      sx={{
        position: 'fixed',
        zIndex: 1200,
        width: BUTTON_SIZE,
        height: BUTTON_SIZE,
        touchAction: 'none',
      }}
    >
      {open && (
        <Paper
          ref={panelRef}
          elevation={8}
          style={{
            top: panelTop,
            left: panelLeft,
            right: panelRight,
          }}
          sx={{
            position: 'fixed',
            width: { xs: 292, sm: 330 },
            maxWidth: 'calc(100vw - 16px)',
            maxHeight: panelMaxHeight,
            mb: 1,
            overflow: 'auto',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            onPointerDown={(event) => startDrag(event, true)}
            sx={{ px: 1.25, py: 1, cursor: 'grab', touchAction: 'none' }}
          >
            <DragIndicatorRounded color="disabled" fontSize="small" />
            <Typography variant="subtitle2" fontWeight={800} sx={{ flex: 1 }}>
              دستیار پنل
            </Typography>
            <IconButton size="small" onClick={() => setOpen(false)} aria-label="بستن دستیار">
              <CloseRounded fontSize="small" />
            </IconButton>
          </Stack>
          <Divider />
          <Stack spacing={1.25} sx={{ p: 1.25 }}>
            <Stack
              direction="row"
              spacing={0.75}
              useFlexGap
              sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
            >
              {quickLinks.map((item) => (
                <Button
                  key={item.href}
                  component={Link}
                  href={item.href}
                  size="small"
                  variant={pathname === item.href ? 'contained' : 'outlined'}
                  startIcon={item.icon}
                  sx={{ minWidth: 0, px: 0.75, whiteSpace: 'normal', lineHeight: 1.35 }}
                >
                  {item.title}
                </Button>
              ))}
            </Stack>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              startIcon={<QrCodeScannerRounded fontSize="small" />}
              onClick={openBarcode}
            >
              باز کردن بارکدگیری
            </Button>
            <TextField
              size="small"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جست‌وجوی بخش‌های پنل"
              InputProps={{ startAdornment: <SearchRounded fontSize="small" /> }}
            />
            <Stack spacing={0.5}>
              {filteredMenu.map((item) => (
                <Button
                  key={item.href}
                  component={Link}
                  href={item.href}
                  size="small"
                  color={pathname === item.href ? 'primary' : 'inherit'}
                  sx={{
                    justifyContent: 'flex-start',
                    textAlign: 'right',
                    minWidth: 0,
                    whiteSpace: 'normal',
                  }}
                  startIcon={item.icon}
                >
                  {item.title}
                </Button>
              ))}
            </Stack>
          </Stack>
        </Paper>
      )}
      <Tooltip title="دستیار پنل">
        <IconButton
          onClick={toggleOpen}
          onPointerDown={startDrag}
          aria-label="دستیار پنل مدیریت"
          sx={{
            width: 58,
            height: 58,
            bgcolor: 'primary.main',
            color: 'primary.contrastText',
            boxShadow: 7,
            cursor: 'grab',
            '&:hover': { bgcolor: 'primary.dark' },
          }}
        >
          <SmartToyRounded />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
