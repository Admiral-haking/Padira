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

export function useAdminAssistantWidgetController() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [position, setPosition] = useState(defaultPosition);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [panelSize, setPanelSize] = useState(defaultPanelSize);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const positionRef = useRef(defaultPosition);
  const suppressClickUntilRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const fallback = { x: 20, y: Math.max(92, window.innerHeight - 230) };
    if (!saved) {
      const next = clampPosition(fallback);
      positionRef.current = next;
      setPosition(next);
      return;
    }
    try {
      const next = clampPosition(sanitizePoint(JSON.parse(saved)));
      positionRef.current = next;
      setPosition(next);
    } catch {
      const next = clampPosition(fallback);
      positionRef.current = next;
      setPosition(next);
    }
  }, []);

  useEffect(() => {
    const syncViewport = () => {
      const nextViewport = { width: window.innerWidth, height: window.innerHeight };
      setViewport(nextViewport);
      const nextPosition = clampPosition(positionRef.current, nextViewport);
      positionRef.current = nextPosition;
      setPosition(nextPosition);
    };
    syncViewport();
    window.addEventListener('resize', syncViewport);
    return () => window.removeEventListener('resize', syncViewport);
  }, []);

  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag?.active || event.pointerId !== drag.pointerId) return;
      event.preventDefault();
      if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) <= 6)
        return;
      drag.moved = true;
      const next = clampPosition({
        x: drag.originX + event.clientX - drag.startX,
        y: drag.originY + event.clientY - drag.startY,
      });
      positionRef.current = next;
      setPosition(next);
    };
    const finishDrag = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag?.active || event.pointerId !== drag.pointerId) return;
      drag.active = false;
      if (drag.moved) suppressClickUntilRef.current = Date.now() + 250;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(positionRef.current));
    };
    window.addEventListener('pointermove', handleMove, { passive: false });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
    };
  }, []);

  const filteredMenu = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return visibleAdminMenu.slice(0, 8);
    return visibleAdminMenu
      .filter((item) => `${item.title} ${item.href}`.toLowerCase().includes(clean))
      .slice(0, 8);
  }, [query]);

  useEffect(() => {
    if (!open || !panelRef.current) return;
    const readSize = () => {
      const rect = panelRef.current?.getBoundingClientRect();
      if (rect) setPanelSize({ width: rect.width, height: rect.height });
    };
    readSize();
    const observer = new ResizeObserver(readSize);
    observer.observe(panelRef.current);
    return () => observer.disconnect();
  }, [open, filteredMenu.length]);

  function isInteractiveTarget(target: EventTarget | null) {
    return (
      target instanceof Element &&
      !!target.closest('button,a,input,textarea,select,[role="button"]')
    );
  }

  function startDrag(event: React.PointerEvent<HTMLElement>, ignoreInteractive = false) {
    if (ignoreInteractive && isInteractiveTarget(event.target)) return;
    const rect = event.currentTarget
      .closest('[data-admin-assistant-anchor]')
      ?.getBoundingClientRect();
    if (!rect) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: positionRef.current.x,
      originY: positionRef.current.y,
      moved: false,
    };
  }

  function toggleOpen() {
    if (Date.now() < suppressClickUntilRef.current) {
      return;
    }
    setOpen((value) => !value);
  }

  function openBarcode() {
    window.dispatchEvent(new CustomEvent('admin:open-barcode'));
  }

  const panelAlignRight = viewport.width > 0 && position.x + panelSize.width > viewport.width - 8;
  const bottomInset = getBottomInset();
  const belowSpace = Math.max(
    0,
    viewport.height - position.y - BUTTON_SIZE - PANEL_GAP - bottomInset,
  );
  const aboveSpace = Math.max(0, position.y - PANEL_GAP - 8);
  const panelBelow = belowSpace >= Math.min(panelSize.height, 260) || belowSpace >= aboveSpace;
  const panelMaxHeight = Math.max(120, panelBelow ? belowSpace : aboveSpace);
  const panelTop = panelBelow
    ? position.y + BUTTON_SIZE + PANEL_GAP
    : Math.max(8, position.y - PANEL_GAP - Math.min(panelSize.height, panelMaxHeight));
  const panelLeft = panelAlignRight ? undefined : Math.max(8, position.x);
  const panelRight = panelAlignRight ? 8 : undefined;

  return {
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
  };
}
