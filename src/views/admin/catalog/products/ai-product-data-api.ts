import { axiosRequest, safeJson } from '@/utils/axios-request';

export async function readMarketplaceContext(productId: string): Promise<string> {
  const response = await axiosRequest(
    `/api/catalog/products/${encodeURIComponent(productId)}/marketplace-context`,
    { credentials: 'include' },
  );
  const payload = await safeJson<Record<string, unknown>>(response);
  if (!response.ok) {
    return JSON.stringify({
      ok: false,
      status: response.status,
      error: payload.error ?? `marketplace_context_failed:${response.status}`,
    });
  }
  return JSON.stringify({ ok: true, ...payload });
}

export async function readDigikalaParentProducts(ids: unknown): Promise<string> {
  const sources = Array.from(
    new Set((Array.isArray(ids) ? ids : []).map(String).filter(Boolean)),
  ).slice(0, 3);
  if (!sources.length) return JSON.stringify({ status: 'no_digikala_parent' });
  const results = await Promise.all(
    sources.map(async (source) => {
      try {
        const response = await axiosRequest(
          `/api/digikala/product-prompt-source?source=${encodeURIComponent(source)}`,
          { credentials: 'include' },
        );
        const payload = await safeJson<Record<string, unknown>>(response);
        return { source, ok: response.ok, status: response.status, ...payload };
      } catch (error) {
        return {
          source,
          ok: false,
          error: error instanceof Error ? error.message : 'request_failed',
        };
      }
    }),
  );
  return JSON.stringify({ status: 'completed', results });
}
