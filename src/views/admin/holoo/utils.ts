import { axiosRequest } from '@/utils/axios-request';
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await axiosRequest(url, { credentials: 'same-origin', ...init });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as any)?.error || `خطا (${res.status})`);
  return data as T;
}

/** Format a ریال amount as تومان (÷۱۰). Use for Holoo data, which is in ریال. */
export function toman(rial: number): string {
  return Math.round((rial || 0) / 10).toLocaleString('fa-IR');
}

/**
 * Format an amount that is ALREADY in تومان (the site's unit, e.g. InvoiceModel
 * grandTotal / line prices) — no division. Avoids the 10× understatement bug.
 */
export function tomanAmount(toman: number): string {
  return Math.round(toman || 0).toLocaleString('fa-IR');
}

export function faDate(iso: string | null): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

export function compactToman(rial: number): string {
  const t = Math.round((rial || 0) / 10);
  const abs = Math.abs(t);
  const sign = t < 0 ? '−' : '';
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)} میلیارد`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)} میلیون`;
  return `${sign}${abs.toLocaleString('fa-IR')}`;
}

// Small chunks keep each HTTP request short (≈1 Holoo call/item) so a long run
// never hits a gateway timeout (504). Reliability over throughput.
export const CHUNK_SIZE = 5;
