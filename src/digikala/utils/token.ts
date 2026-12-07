import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { dgk_auth_refresh_token } from '@/services/digikala/auth';
import { assertDgkAuthNotDead, clearDgkAuthDead, markDgkAuthDead } from './auth-state';

type Token = {
  access_token: string;
  refresh_token: string;
  access_token_expires_at: {
    date: string;
    timezone_type: number;
    timezone: 'Asia/Tehran';
  };
  refresh_token_expires_at: {
    date: string;
    timezone_type: 3;
    timezone: 'Asia/Tehran';
  };
};

const refreshInFlight = new Map<string, Promise<string>>();

function flattenDgkErrors(data: unknown): string[] {
  const payload = data as
    | {
        errors?: unknown;
        messages?: Array<{ message?: unknown }>;
        message?: unknown;
      }
    | undefined;

  const errors = payload?.errors;
  const list: string[] = [];

  if (Array.isArray(errors)) {
    list.push(...errors.map((item) => String(item)));
  } else if (errors && typeof errors === 'object') {
    list.push(
      ...Object.values(errors as Record<string, unknown>)
        .flat()
        .map((item) => String(item)),
    );
  }

  if (Array.isArray(payload?.messages)) {
    list.push(...payload.messages.map((item) => String(item?.message ?? '')));
  }

  if (payload?.message) list.push(String(payload.message));

  return list.filter(Boolean);
}

function isPermanentDgkAuthError(error: unknown) {
  const err = error as { status?: number; data?: unknown };
  if (err?.status === 429) return false;
  if (typeof err?.status === 'number' && err.status >= 500) return false;

  const messages = flattenDgkErrors(err?.data);
  if (
    messages.some(
      (item) =>
        item.includes('seller.service.token.not.valid') ||
        item.includes('Invalid token') ||
        item.includes('invalid authorization header'),
    )
  ) {
    return true;
  }

  return err?.status === 401 || err?.status === 403;
}

function getDgkAuthErrorMessage(error: unknown) {
  const messages = flattenDgkErrors((error as { data?: unknown })?.data);
  if (messages.length) return messages.join(' | ');
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  return 'digikala_auth_failed';
}

async function setDgkAuthStatus(
  vendorId: string,
  status: 'ok' | 'reauth_required' | 'refresh_token_expired',
  message?: string,
) {
  await setServiceInfo('dgk', 'auth_status', vendorId, {
    status,
    message,
    updatedAt: new Date().toISOString(),
  }).catch(() => {
    /* token flow must not fail just because status persistence failed */
  });
}

async function refreshDgkTokenOnce(
  vendorId: string,
  body: { access_token: string; refresh_token: string },
) {
  const running = refreshInFlight.get(vendorId);
  if (running) return running;

  const promise = (async () => {
    try {
      const res = await dgk_auth_refresh_token(body, vendorId);
      clearDgkAuthDead(vendorId);
      await setDgkAuthStatus(vendorId, 'ok');
      return res.access_token;
    } catch (err) {
      if (isPermanentDgkAuthError(err)) {
        markDgkAuthDead(vendorId);
        await setDgkAuthStatus(vendorId, 'reauth_required', getDgkAuthErrorMessage(err));
      }
      throw err;
    }
  })();

  refreshInFlight.set(vendorId, promise);
  try {
    return await promise;
  } finally {
    if (refreshInFlight.get(vendorId) === promise) refreshInFlight.delete(vendorId);
  }
}

/**
 * Digikala returns token expiry as "YYYY-MM-DD HH:mm:ss.ffffff" in Asia/Tehran
 * with NO timezone offset. `new Date(...)` parses that as the SERVER's local
 * time, so on a UTC server the access token looked valid ~3.5h longer than it
 * actually was — we kept sending an expired token and Digikala replied
 * "Token expired" instead of us refreshing in time. Parse it explicitly as
 * Tehran time (+03:30, fixed — Iran dropped DST in 2022).
 */
function parseTehranDate(raw?: string): number {
  if (!raw || typeof raw !== 'string') return NaN;
  let s = raw
    .trim()
    .replace(' ', 'T')
    .replace(/(\.\d{3})\d+/, '$1');
  if (!/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) s += '+03:30';
  const t = new Date(s).getTime();
  return Number.isFinite(t) ? t : NaN;
}

export async function getDgkToken(vendorId: string) {
  assertDgkAuthNotDead(vendorId);

  const token = await getServiceInfo<Token>('dgk', 'auth_token', vendorId);

  if (!token) throw new Error('no token found for digikala!');

  const { access_token, access_token_expires_at, refresh_token, refresh_token_expires_at } = token;

  const accessExpiry = parseTehranDate(access_token_expires_at?.date);
  // Refresh a bit early; if the expiry is unparseable, refresh rather than risk
  // sending a dead token.
  if (Number.isFinite(accessExpiry) && accessExpiry - 6e4 * 5 > Date.now()) {
    clearDgkAuthDead(vendorId);
    return access_token;
  }

  const refresh_time = parseTehranDate(refresh_token_expires_at?.date);

  if (Number.isFinite(refresh_time) && refresh_time < Date.now()) {
    markDgkAuthDead(vendorId);
    await setDgkAuthStatus(vendorId, 'refresh_token_expired', 'digikala_refresh_token_expired');
    throw new Error('you need to validate your digikala again. tokens expired!');
  }

  return refreshDgkTokenOnce(vendorId, { access_token, refresh_token });
}
export async function forceDgkRefreshToken(vendorId: string) {
  const token = await getServiceInfo<Token>('dgk', 'auth_token', vendorId);

  if (!token) throw new Error('no token found for digikala!');

  const { access_token, refresh_token, refresh_token_expires_at } = token;

  const refresh_time = parseTehranDate(refresh_token_expires_at?.date);

  if (Number.isFinite(refresh_time) && refresh_time < Date.now()) {
    markDgkAuthDead(vendorId);
    await setDgkAuthStatus(vendorId, 'refresh_token_expired', 'digikala_refresh_token_expired');
    throw new Error('you need to validate your digikala again. tokens expired!');
  }

  return refreshDgkTokenOnce(vendorId, { access_token, refresh_token });
}
