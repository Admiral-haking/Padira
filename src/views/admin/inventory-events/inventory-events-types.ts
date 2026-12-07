import type { InventoryTimelineEvent } from '@/services/inventory/inventory-event-timeline';

export type { InventoryTimelineEvent };

export type InventoryEventsResponse = {
  variant: {
    variantId: string;
    productId: string;
    title: string;
    slug: string;
    sku?: string;
    barcode?: string;
    inventory?: {
      quantity?: number;
      baseQuantity?: number;
      inventoryVersion?: number;
      lastStockChangeReason?: string;
    };
  };
  events: InventoryTimelineEvent[];
  nextCursor: string | null;
  counts: { movements: number; audits: number; alerts: number };
};

export type EventTypeFilter = 'movement' | 'audit' | 'alert';

export const EVENT_TYPE_LABELS: Record<EventTypeFilter, string> = {
  movement: 'حرکت موجودی',
  audit: 'تغییر ادمین',
  alert: 'هشدار',
};

export const numberFormatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 });

export function severityColor(
  severity: string,
): 'default' | 'info' | 'warning' | 'error' | 'success' {
  if (severity === 'critical' || severity === 'error') return 'error';
  if (severity === 'high' || severity === 'warning') return 'warning';
  if (severity === 'info' || severity === 'low') return 'info';
  return 'default';
}

export function formatEventTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '—';
  return new Intl.DateTimeFormat('fa-IR', { timeStyle: 'short' }).format(date);
}

export function formatEventDay(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'نامعتبر';
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full' }).format(date);
}

/**
 * Group the flat feed into day buckets so the rail reads as a calendar instead
 * of an undifferentiated list of timestamps.
 */
export function groupEventsByDay(events: InventoryTimelineEvent[]) {
  const groups: { day: string; label: string; events: InventoryTimelineEvent[] }[] = [];
  for (const event of events) {
    const day = event.at.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.day === day) {
      last.events.push(event);
      continue;
    }
    groups.push({ day, label: formatEventDay(event.at), events: [event] });
  }
  return groups;
}
