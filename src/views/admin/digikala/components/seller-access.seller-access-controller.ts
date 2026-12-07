'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { axiosRequest } from '@/utils/axios-request';
import { dgkGet, dgkRequest } from './dgk-proxy';

export interface DgkScope {
  key?: string;
  title?: string;
  description?: string;
  access?: string;
}

export interface WebhookInfo {
  all_event_types?: Record<string, string>;
  allowed_event_types?: string[];
  active_event_types?: string[];
  activation_status?: string;
}

/**
 * `GET /auth/scopes` and the `webhook/*` subscription endpoints.
 *
 * The scopes list is the catalogue the service defines — holding a scope still
 * requires Digikala's approval — while the webhook block shows which event types
 * this client may and does receive.
 */
export function useSellerAccessController({ vendorId }: { vendorId: string }) {
  const [scopes, setScopes] = useState<DgkScope[]>([]);
  const [webhook, setWebhook] = useState<WebhookInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sellerCode, setSellerCode] = useState('');
  const [sellerCodeConfigured, setSellerCodeConfigured] = useState(false);
  const [savingSellerCode, setSavingSellerCode] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.allSettled([
      dgkGet<{ data?: { data?: { items?: DgkScope[] } } }>(vendorId, 'auth/scopes'),
      dgkGet<{ data?: { data?: WebhookInfo } }>(vendorId, 'webhook/event-types'),
      axiosRequest(`/api/digikala/seller-code?vendorId=${encodeURIComponent(vendorId)}`, {
        credentials: 'include',
      }).then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || `خطای ${res.status}`);
        return json as { sellerCode?: string; configured?: boolean };
      }),
    ])
      .then(([scopeRes, webhookRes, sellerCodeRes]) => {
        const failures: string[] = [];
        if (scopeRes.status === 'fulfilled') {
          const items = scopeRes.value?.data?.data?.items;
          setScopes(Array.isArray(items) ? items : []);
        } else {
          failures.push('دسترسی‌ها');
        }
        if (webhookRes.status === 'fulfilled') {
          setWebhook((webhookRes.value?.data?.data ?? null) as WebhookInfo);
        } else {
          failures.push('وب‌هوک');
        }
        if (sellerCodeRes.status === 'fulfilled') {
          setSellerCode(String(sellerCodeRes.value.sellerCode ?? ''));
          setSellerCodeConfigured(Boolean(sellerCodeRes.value.configured));
        } else {
          failures.push('کد فروشندگی');
        }
        if (failures.length === 3) {
          const reason = (scopeRes as PromiseRejectedResult).reason as Error;
          setError(reason?.message ?? 'خطا در بارگیری دسترسی‌ها');
        }
      })
      .finally(() => setLoading(false));
  }, [vendorId]);

  async function saveSellerCode() {
    const value = sellerCode.trim();
    if (!value) {
      toast.error('کد فروشندگی را وارد کنید');
      return;
    }
    setSavingSellerCode(true);
    try {
      const res = await axiosRequest('/api/digikala/seller-code', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vendorId, sellerCode: value }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || `خطای ${res.status}`);
      setSellerCodeConfigured(true);
      toast.success('کد فروشندگی دیجی‌کالا ذخیره شد');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'ذخیره کد فروشندگی ناموفق بود');
    } finally {
      setSavingSellerCode(false);
    }
  }

  useEffect(load, [load]);

  async function run(path: string, body: Record<string, unknown>, successMessage: string) {
    setBusy(true);
    try {
      await dgkRequest(vendorId, 'POST', path, { body });
      toast.success(successMessage);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در انجام درخواست');
    } finally {
      setBusy(false);
    }
  }

  return {
    vendorId,
    scopes,
    webhook,
    loading,
    busy,
    error,
    sellerCode,
    setSellerCode,
    sellerCodeConfigured,
    savingSellerCode,
    saveSellerCode,
    load,
    setSubscriptionActive: (activation: boolean) =>
      run(
        'webhook/subscription/change-activation',
        { activation },
        activation ? 'اشتراک وب‌هوک فعال شد' : 'اشتراک وب‌هوک غیرفعال شد',
      ),
    subscribe: (eventTypes: string[]) =>
      run('webhook/subscription', { event_types: eventTypes }, 'رویدادها فعال شد'),
    unsubscribe: (eventTypes: string[]) =>
      run('webhook/unsubscription', { event_types: eventTypes }, 'رویدادها غیرفعال شد'),
  };
}
