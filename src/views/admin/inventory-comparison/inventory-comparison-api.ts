import { axiosRequest } from '@/utils/axios-request';
import { splitInventorySyncIds } from '@/lib/inventory-sync-batching';

export async function requestInventorySync(variantIds: string[]) {
  return axiosRequest('/api/admin/inventory-comparison', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ variantIds }),
  });
}

/**
 * Send an arbitrary manual selection without allowing a single request to
 * exceed the provider/route safety bound. Results are merged, never replaced;
 * a failed batch therefore remains visible beside successful batches.
 */
export async function requestInventorySyncBatched(variantIds: string[]) {
  const batches = splitInventorySyncIds(variantIds);
  const payloads: Record<string, any>[] = [];
  const errors: string[] = [];
  let allResponsesOk = true;

  for (const batch of batches) {
    const response = await requestInventorySync(batch);
    allResponsesOk = allResponsesOk && response.ok;
    const payload = (await response.json().catch(() => ({}))) as Record<string, any>;
    if (payload && typeof payload === 'object') payloads.push(payload);
    if (!response.ok && payload?.error) errors.push(String(payload.error));
  }

  const sum = (key: string) =>
    payloads.reduce((total, payload) => total + Number(payload[key] ?? 0), 0);
  const results = payloads.flatMap((payload) =>
    Array.isArray(payload.results) ? payload.results : [],
  );
  const merged = {
    ok:
      allResponsesOk &&
      payloads.length === batches.length &&
      payloads.every((payload) => payload.ok !== false),
    requested: sum('requested'),
    accepted: sum('accepted'),
    processed: sum('processed'),
    truncated: payloads.some((payload) => payload.truncated === true),
    synced: sum('synced'),
    partial: sum('partial'),
    failed: sum('failed'),
    skipped: sum('skipped'),
    serviceRequests: sum('serviceRequests'),
    serviceSucceeded: sum('serviceSucceeded'),
    serviceFailed: sum('serviceFailed'),
    errors: Array.from(
      new Set([
        ...errors,
        ...payloads.flatMap((payload) => (Array.isArray(payload.errors) ? payload.errors : [])),
      ]),
    ).slice(0, 20),
    results,
    message:
      payloads.find((payload) => payload.message)?.message ||
      (errors.length ? 'حداقل یک batch همگام‌سازی ناموفق بود.' : undefined),
  };

  return new Response(JSON.stringify(merged), {
    status: merged.ok ? 200 : merged.serviceSucceeded > 0 ? 200 : 502,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function fetchInventorySyncControl(requestUrl: string) {
  const response = await axiosRequest(requestUrl, { credentials: 'include' });
  if (!response.ok) throw new Error('دریافت وضعیت سینک موجودی ناموفق بود.');
  return response.json() as Promise<{ data: { inventorySyncEnabled: boolean } }>;
}

export async function updateInventorySyncControl(inventorySyncEnabled: boolean) {
  return axiosRequest('/api/admin/inventory-sync-control', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ inventorySyncEnabled }),
  });
}

export async function runInventorySyncQueue() {
  return axiosRequest('/api/admin/sync-jobs', { method: 'POST', credentials: 'include' });
}

export async function retryInventorySyncJob(jobId: string) {
  return axiosRequest('/api/admin/sync-jobs', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId }),
  });
}
