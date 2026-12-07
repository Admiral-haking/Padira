import type { IDgkOrderResponse } from '@/services/digikala/sync-active-orders';

export type OrderItem = IDgkOrderResponse['data']['items'][number];

export function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function commitmentColor(iso: string): 'error' | 'warning' | 'success' | 'default' {
  const diff = new Date(iso).getTime() - Date.now();
  const hours = diff / 3_600_000;
  if (hours < 0) return 'error';
  if (hours < 24) return 'warning';
  return 'success';
}
