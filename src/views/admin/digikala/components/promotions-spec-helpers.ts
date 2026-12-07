import { axiosRequest } from '@/utils/axios-request';
export function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function toman(rial: number) {
  return Math.round(rial / 10).toLocaleString('fa-IR');
}

export const STATUS_LABELS: Record<
  string,
  { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' }
> = {
  active: { label: 'فعال', color: 'success' },
  inactive: { label: 'غیرفعال', color: 'default' },
  pending: { label: 'در انتظار', color: 'warning' },
  rejected: { label: 'رد شده', color: 'error' },
  approved: { label: 'تایید شده', color: 'success' },
  ended: { label: 'پایان یافته', color: 'default' },
};

export function callProxy(
  vendorId: string,
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
) {
  const sep = path.includes('?') ? '&' : '?';
  const url = `/api/digikala/open-api/${path}${sep}vendorId=${encodeURIComponent(vendorId)}`;
  return axiosRequest(url, {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  }).then(async (r) => {
    const json = await r.json().catch(() => null);
    if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
    return json;
  });
}
