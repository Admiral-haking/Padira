import { Get, PATCH } from '@/services/http/client';
import {
  SnappOrderDetailResponse,
  SnappOrdersResponse,
  SnappProductsResponse,
  SnappSingleProductResponse,
  SnappUpdateProductsBody,
  SnappUpdateProductsResponse,
  SnappVendorDetailResponse,
  SnappVendorsResponse,
} from './type';
import { snappApiRoutes } from '../constants/routes';
import { snpGetToken } from '@/services/snapp/token';
import {
  createSnappShopSdkClient,
  isMarketplaceSdkCredentialsUnavailable,
  isMarketplaceSdkResponseCompatibilityError,
} from '@/services/marketplace/sdk-clients';

type SnappSdkClient = Awaited<ReturnType<typeof createSnappShopSdkClient>>;

async function withSnappSdk<T>(
  vendorId: string,
  sdkCall: (client: SnappSdkClient) => Promise<T>,
  legacyCall: () => Promise<T>,
  fallbackOnReadValidation = false,
): Promise<T> {
  try {
    const client = await createSnappShopSdkClient(vendorId);
    return await sdkCall(client);
  } catch (error) {
    // A legacy credential shape is used by older fixtures and by operators
    // during credential rotation. Read-only calls may also use the tolerant
    // adapter when the SDK rejects a nullable provider response. Mutations do
    // not use that compatibility fallback, so an accepted mutation is never
    // repeated through a second transport.
    if (
      isMarketplaceSdkCredentialsUnavailable(error) ||
      (fallbackOnReadValidation && isMarketplaceSdkResponseCompatibilityError(error))
    ) {
      return legacyCall();
    }
    throw error;
  }
}

function mapSnappSdkError(error: unknown): never {
  if (error instanceof Error && (error as Error & { status?: number }).status) throw error;
  const source = error as {
    message?: string;
    status?: number;
    code?: string | number;
    trackId?: string;
    details?: unknown;
  };
  const details = source.details as { rejectedRows?: unknown[]; rows?: unknown[] } | undefined;
  const isPartialSuccess =
    source.code === 'SNAPP_SHOP_PARTIAL_SUCCESS' ||
    source.code === 'snapp_product_update_rejected' ||
    Array.isArray(details?.rejectedRows);
  const mapped = new Error(source.message || 'snapp marketplace request failed') as Error & {
    status?: number;
    data?: unknown;
    upstreamCode?: string;
    trackId?: string;
  };
  mapped.status = isPartialSuccess ? 422 : Number.isFinite(source.status) ? source.status : 502;
  mapped.data = source.details;
  mapped.upstreamCode = isPartialSuccess
    ? 'snapp_product_update_rejected'
    : source.code !== undefined
      ? String(source.code)
      : undefined;
  mapped.trackId = source.trackId;
  throw mapped;
}

export async function snpGetVendors(vendorId: string) {
  return withSnappSdk(
    vendorId,
    async (client) => ({ status: true, data: await client.vendors.list() }) as SnappVendorsResponse,
    async () => Get<SnappVendorsResponse>(snappApiRoutes.vendors, await snpGetToken(vendorId)),
    true,
  );
}

export async function snpGetVendorDetails(vendorId: string, vendor_id: string) {
  return withSnappSdk(
    vendorId,
    async (client) =>
      ({ status: true, data: await client.vendors.get(vendor_id) }) as SnappVendorDetailResponse,
    async () =>
      Get<SnappVendorDetailResponse>(
        snappApiRoutes.vendor_details(vendor_id),
        await snpGetToken(vendorId),
      ),
    true,
  );
}

export async function snpGetProducts(vendorId: string, vendor_id: string, page: number = 1) {
  return withSnappSdk(
    vendorId,
    async (client) =>
      client.products.list({
        vendorId: vendor_id,
        page,
        size: 50,
      }) as Promise<SnappProductsResponse>,
    async () =>
      Get<SnappProductsResponse>(
        snappApiRoutes.products(vendor_id).concat(`?page=${page}`),
        await snpGetToken(vendorId),
      ),
    true,
  );
}

export async function snpGetProductDetails(
  vendorId: string,
  vendor_id: string,
  product_id: string,
) {
  return withSnappSdk(
    vendorId,
    async (client) =>
      ({
        status: true,
        data: await client.products.get(vendor_id, product_id),
      }) as SnappSingleProductResponse,
    async () =>
      Get<SnappSingleProductResponse>(
        snappApiRoutes.product_detail(vendor_id, product_id),
        await snpGetToken(vendorId),
      ),
    true,
  );
}

export async function snpUpdateProducts(
  vendorId: string,
  vendor_id: string,
  body: SnappUpdateProductsBody,
) {
  const legacy = async () => {
    // NB: the live Snapp API only supports PATCH here (it returns 405 for PUT,
    // despite the docs saying PUT). Keep PATCH.
    return PATCH<SnappUpdateProductsResponse>(
      snappApiRoutes.products(vendor_id),
      body,
      await snpGetToken(vendorId),
    );
  };

  // The SDK deliberately requires the complete mutation contract. Keep the
  // legacy path for older callers that intentionally send a partial payload;
  // this avoids changing the external payload semantics while all complete
  // updates use the SDK transport and its bounded chunking/validation.
  const complete = body.products.every(
    (product) => Number.isFinite(product.price) && Number.isFinite(product.stock),
  );
  type SnappSdkProductUpdate = Parameters<SnappSdkClient['products']['update']>[1][number];
  const response = complete
    ? await withSnappSdk(
        vendorId,
        async (client) => {
          try {
            const sdkProducts = body.products as SnappSdkProductUpdate[];
            const result = await client.products.update(vendor_id, sdkProducts, {
              method: 'PATCH',
              chunkSize: 50,
            });
            return {
              status: result.accepted,
              data: result.rows.map((row) => ({
                d: row.id ?? '',
                sku: row.sku,
                status: row.status,
                messages: row.messages,
              })),
            } as SnappUpdateProductsResponse;
          } catch (error) {
            return mapSnappSdkError(error);
          }
        },
        legacy,
      )
    : await legacy();
  // Snapp can return HTTP 200 while rejecting individual rows in `data`.
  // Treat that as an upstream failure; otherwise callers report success and
  // only discover the unchanged stock several seconds later during read-back.
  const rejected = Array.isArray(response?.data)
    ? response.data.filter((item) => item?.status === false)
    : [];
  if (response?.status === false || rejected.length) {
    const details = rejected
      .map((item) => {
        const sku = String(item?.sku || item?.d || 'unknown');
        const messages = Array.isArray(item?.messages)
          ? item.messages.filter(Boolean).join('، ')
          : '';
        return `${sku}${messages ? `: ${messages}` : ': rejected'}`;
      })
      .join(' | ');
    const error = new Error(
      `snapp_product_update_rejected${details ? `: ${details}` : ''}`,
    ) as Error & {
      status?: number;
      data?: unknown;
      upstreamCode?: string;
    };
    error.status = 422;
    error.data = response;
    error.upstreamCode = 'snapp_product_update_rejected';
    throw error;
  }
  return response;
}

export async function snpGetOrders(vendorId: string, vendor_id: string, cursor: string = '') {
  // Build the cursor query correctly: only append when present, and always as
  // a proper ?cursor=<value> key (the previous `cursor ?? ...` produced a
  // malformed URL, so no orders ever came back).
  const qs = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  return withSnappSdk(
    vendorId,
    async (client) =>
      client.orders.history({
        vendorId: vendor_id,
        ...(cursor ? { cursor } : {}),
      }) as Promise<SnappOrdersResponse>,
    async () =>
      Get<SnappOrdersResponse>(
        snappApiRoutes.orders(vendor_id).concat(qs),
        await snpGetToken(vendorId),
      ),
    true,
  );
}
export async function snpGetOrderDetail(vendorId: string, vendor_id: string, orderId: string) {
  return withSnappSdk(
    vendorId,
    async (client) =>
      ({
        status: true,
        data: await client.orders.get(vendor_id, orderId),
      }) as SnappOrderDetailResponse,
    async () =>
      Get<SnappOrderDetailResponse>(
        snappApiRoutes.order_details(vendor_id, orderId),
        await snpGetToken(vendorId),
      ),
    true,
  );
}
