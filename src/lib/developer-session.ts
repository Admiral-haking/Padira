import { getAuthCookieValue, verifyJwt } from '@/lib/auth';
import { isDeveloperPhone } from '@/lib/developer-access';

/** A verified OTP session for the configured developer phone can unlock the developer area. */
export async function hasDeveloperSession(): Promise<boolean> {
  const token = await getAuthCookieValue();
  if (!token) return false;

  try {
    return isDeveloperPhone(verifyJwt(token).phone);
  } catch {
    return false;
  }
}
