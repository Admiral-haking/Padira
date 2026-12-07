export const STATUS_LABEL: Record<
  string,
  { label: string; color: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  pending: { label: 'در انتظار', color: 'warning' },
  created: { label: 'ایجاد شده', color: 'info' },
  sent: { label: 'ارسال شده', color: 'primary' },
  received: { label: 'دریافت شده', color: 'success' },
  cancelled: { label: 'لغو شده', color: 'error' },
  processing: { label: 'در پردازش', color: 'info' },
  delivered: { label: 'تحویل داده شد', color: 'success' },
  returned: { label: 'مرجوع شده', color: 'error' },
};

export function statusChip(status: string, title?: string) {
  const s = STATUS_LABEL[status];
  return { label: title || s?.label || status, color: s?.color ?? ('default' as const) };
}

export function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
