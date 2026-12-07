import { holooRequest, unwrapHolooSuccess } from './client';
import { holooRoutes } from '@/holoo/constants/routes';
import type { HolooHavalehInput, HolooReceiveInput, HolooSuccess } from '@/holoo/types';

/** POST /Payment/Havaleh — record an account transfer (حواله طرف حساب). */
export async function createHolooHavaleh(
  input: HolooHavalehInput,
): Promise<HolooSuccess['Success']> {
  const res = await holooRequest<HolooSuccess>({
    method: 'POST',
    path: holooRoutes.havaleh,
    body: { payinfo: input },
  });
  return unwrapHolooSuccess(res, 'ثبت حواله');
}

/** POST /Payment/ReceiveFromCustomer — record a receipt from an account. */
export async function createHolooReceive(
  input: HolooReceiveInput,
): Promise<HolooSuccess['Success']> {
  const res = await holooRequest<HolooSuccess>({
    method: 'POST',
    path: holooRoutes.receiveFromCustomer,
    body: { payinfo: input },
  });
  return unwrapHolooSuccess(res, 'ثبت دریافت');
}
