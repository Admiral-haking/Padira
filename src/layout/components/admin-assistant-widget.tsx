'use client';
import { useAdminAssistantWidgetController } from './admin-assistant-widget.admin-assistant-widget-controller';
import { renderAdminAssistantWidget } from './admin-assistant-widget.admin-assistant-widget-view';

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

export const STORAGE_KEY = 'admin-assistant-position-v2';
export const BUTTON_SIZE = 58;
export const PANEL_GAP = 10;
export const PANEL_WIDTH = 330;
export const defaultPosition = { x: 20, y: 150 };
export const defaultPanelSize = { width: PANEL_WIDTH, height: 360 };
export const quickLinks = [
  { title: 'سفارش‌ها', href: '/admin/orders', icon: <ReceiptLongRounded fontSize="small" /> },
  { title: 'پیگیری', href: '/admin/tracking', icon: <TrackChangesRounded fontSize="small" /> },
  {
    title: 'موجودی',
    href: '/admin/inventory-comparison',
    icon: <Inventory2Rounded fontSize="small" />,
  },
  {
    title: 'سلامت',
    href: '/admin/marketplace-health',
    icon: <TroubleshootRounded fontSize="small" />,
  },
];

export type Point = { x: number; y: number };

export function sanitizePoint(value: unknown): Point {
  const raw = value as Partial<Point> | null;
  const x = typeof raw?.x === 'number' && Number.isFinite(raw.x) ? raw.x : defaultPosition.x;
  const y = typeof raw?.y === 'number' && Number.isFinite(raw.y) ? raw.y : defaultPosition.y;
  return { x, y };
}

export function getBottomInset() {
  if (typeof window === 'undefined') return 8;
  return window.matchMedia('(max-width: 899.95px)').matches ? 78 : 8;
}

export function clampPosition(
  next: Point,
  viewport = { width: window.innerWidth, height: window.innerHeight },
) {
  const maxX = Math.max(8, viewport.width - BUTTON_SIZE - 8);
  const maxY = Math.max(8, viewport.height - BUTTON_SIZE - getBottomInset());
  return { x: Math.min(Math.max(8, next.x), maxX), y: Math.min(Math.max(8, next.y), maxY) };
}

export default function AdminAssistantWidget() {
  const model = useAdminAssistantWidgetController();
  return renderAdminAssistantWidget(model);
}
