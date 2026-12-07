import { POST } from '@/services/http/client';
import { BSL_TRANSPORTS, bslApiRoutes } from '@/basalaam/constants/route';
import { bslBearerHeader } from './auth';
import { executeMarketplaceMutation } from '@/services/marketplace/adapter-contract';

export async function bslOrderAccept(vendorId: string, parcel_id: number) {
  const { headers } = await bslBearerHeader(vendorId);

  const mutation = await executeMarketplaceMutation({
    execute: () => POST<{ result: true }>(bslApiRoutes.order_accept(parcel_id), {}, headers),
    attempts: 3,
    baseDelayMs: 700,
  });

  return mutation.response;
}

export async function bslOrderSend(
  vendorId: string,
  parcel_id: number,
  shipping_method: BSL_TRANSPORTS,
  tracking_code: string,
) {
  const { headers } = await bslBearerHeader(vendorId);

  const mutation = await executeMarketplaceMutation({
    execute: () =>
      POST<{ result: true }>(
        bslApiRoutes.order_send(parcel_id),
        { shipping_method, tracking_code },
        headers,
      ),
    attempts: 3,
    baseDelayMs: 700,
  });

  return mutation.response;
}
