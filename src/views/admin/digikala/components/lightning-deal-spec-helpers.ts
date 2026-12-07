import { axiosRequest } from '@/utils/axios-request';
export function toman(rial: number) {
  return Math.round(rial / 10).toLocaleString('fa-IR');
}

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

export const BID_STATUS: Record<
  string,
  { label: string; color: 'default' | 'primary' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: 'در انتظار', color: 'warning' },
  payment: { label: 'در انتظار پرداخت', color: 'warning' },
  productSupply: { label: 'تأمین کالا', color: 'primary' },
  approvedWinner: { label: 'برنده تایید شده', color: 'success' },
  live: { label: 'فعال', color: 'success' },
  ended: { label: 'پایان یافته', color: 'default' },
  lost: { label: 'بازنده', color: 'error' },
};
