import { PROVINCE_NAMES, isCityInProvince } from '@/utils/location';

export function normalizeAddressLocation(state?: string | null, city?: string | null) {
  const normalizedState = state && PROVINCE_NAMES.includes(state) ? state : '';
  const normalizedCity =
    normalizedState && city && isCityInProvince(city, normalizedState) ? city : '';
  return { state: normalizedState, city: normalizedCity };
}
