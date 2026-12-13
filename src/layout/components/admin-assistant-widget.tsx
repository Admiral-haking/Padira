'use client';
import { useAdminAssistantWidgetController } from './admin-assistant-widget.admin-assistant-widget-controller';
import { renderAdminAssistantWidget } from './admin-assistant-widget.admin-assistant-widget-view';
import { Activity, Package, Receipt, Route } from 'lucide-react';

export const STORAGE_KEY = 'admin-assistant-position-v2';
export const BUTTON_SIZE = 58;
export const PANEL_GAP = 10;
export const PANEL_WIDTH = 330;
export const defaultPosition = { x: 20, y: 150 };
export const defaultPanelSize = { width: PANEL_WIDTH, height: 360 };
export const quickLinks = [
  { title: 'سفارش‌ها', href: '/admin/orders', icon: <Receipt aria-hidden="true" /> },
  { title: 'پیگیری', href: '/admin/tracking', icon: <Route aria-hidden="true" /> },
  { title: 'موجودی', href: '/admin/inventory-comparison', icon: <Package aria-hidden="true" /> },
  { title: 'سلامت', href: '/admin/marketplace-health', icon: <Activity aria-hidden="true" /> },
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
