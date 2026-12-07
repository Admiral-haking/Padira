import { getServiceInfo, setServiceInfo } from '@/services/settings/servicesService';
import { currentSiteKey } from '@/services/settings/siteScope';
import { getVendorsFresh, setVendors } from '@/services/settings/vendorService';
import { Get } from '@/services/http/client';
import { SnappVendorsResponse } from '@/snapp/api/type';
import { snappApiRoutes } from '@/snapp/constants/routes';

type StoredSnappCredentials = {
  token?: unknown;
  client_code?: unknown;
  /** Legacy field kept for credentials saved before the client-code rename. */
  client_secret?: unknown;
};

function stripOuterQuotes(value: string) {
  return value
    .trim()
    .replace(/^(?:['"])([\s\S]*)(?:['"])$/, '$1')
    .trim();
}

export function normalizeSnappToken(value: string) {
  return stripOuterQuotes(value)
    .replace(/^authorization\s*:\s*/i, '')
    .replace(/^bearer\s+/i, '')
    .trim();
}

export function normalizeSnappClientCode(value: string) {
  return stripOuterQuotes(value)
    .replace(/^(?:user-agent|client(?:[_ -]?code)?)\s*:\s*/i, '')
    .trim();
}

function providerAuthFailure(error: any) {
  const status = Number(error?.status ?? error?.statusCode ?? error?.data?.code);
  const providerCode = String(error?.upstreamCode ?? error?.data?.code ?? '');
  const providerMessage = String(error?.data?.message ?? error?.message ?? '');

  if (providerCode === '301008' || /ابتدا\s+لاگین|login/i.test(providerMessage)) {
    return 'اسنپ‌شاپ کد ۳۰۱۰۰۸ برگرداند: توکن API یا کد یکتای User-Agent معتبر/فعال نیست. از پنل فروشندگان یک توکن جدید بگیرید؛ نام کاربری و رمز پنل جایگزین این دو مقدار نیست.';
  }
  if (status === 401 || status === 403 || error?.data?.status === false) {
    return 'اطلاعات توکن یا کد یکتای اسنپ‌شاپ صحیح نیست؛ توکن را بدون Bearer و کد یکتا را دقیقاً از پنل کپی کنید';
  }
  if (status === 429)
    return 'اسنپ‌شاپ موقتاً درخواست‌ها را محدود کرده است؛ چند دقیقه بعد دوباره تلاش کنید';
  if (status >= 500) return 'سرویس اسنپ‌شاپ موقتاً در دسترس نیست؛ ثبت اتصال انجام نشد';
  return 'اعتبارسنجی اسنپ‌شاپ انجام نشد؛ وضعیت اتصال و دسترسی سرور را بررسی کنید';
}

export async function snpSetToken(vendorId: string, token: string, clientCode: string) {
  const normalizedVendorId = vendorId.trim();
  const normalizedToken = normalizeSnappToken(token);
  const normalizedClientCode = normalizeSnappClientCode(clientCode);

  if (!normalizedVendorId || !normalizedToken || !normalizedClientCode) {
    return 'اطلاعات اتصال اسنپ کامل نیست';
  }

  let res: SnappVendorsResponse;
  try {
    res = await Get<SnappVendorsResponse>(snappApiRoutes.vendors, {
      'User-Agent': normalizedClientCode,
      Authorization: `Bearer ${normalizedToken}`,
    });

    // The provider contract is a boolean success flag. Do not treat values
    // such as "error", "ok" or 1 as successful: persisting them would make
    // the local panel look connected while every later request is rejected.
    if (res?.status !== true) {
      throw Object.assign(new Error('Snapp authentication failed'), {
        status: 401,
        data: res,
        upstreamCode:
          res && typeof res === 'object' && 'code' in res ? String(res.code) : undefined,
      });
    }
    if (!Array.isArray(res.data)) {
      throw Object.assign(new Error('Snapp returned an invalid vendor list'), {
        status: 502,
        data: res,
      });
    }
  } catch (err: any) {
    return providerAuthFailure(err);
  }

  // Only persist after the provider has accepted the exact normalized headers.
  // Storage errors intentionally escape this block so the route can distinguish
  // “provider rejected credentials” from “database registration failed”.
  await setServiceInfo('snapp', 'token', normalizedVendorId, {
    token: normalizedToken,
    client_code: normalizedClientCode,
  });
  await setVendors('snapp', normalizedVendorId, currentSiteKey());

  const stored = await getServiceInfo<StoredSnappCredentials>('snapp', 'token', normalizedVendorId);
  const storedToken = typeof stored?.token === 'string' ? normalizeSnappToken(stored.token) : '';
  const storedClientCodeSource = stored?.client_code ?? stored?.client_secret;
  const storedClientCode =
    typeof storedClientCodeSource === 'string'
      ? normalizeSnappClientCode(storedClientCodeSource)
      : '';
  const registeredVendors = await getVendorsFresh('snapp', currentSiteKey());

  if (
    storedToken !== normalizedToken ||
    storedClientCode !== normalizedClientCode ||
    !registeredVendors.includes(normalizedVendorId)
  ) {
    throw new Error('snapp_credentials_registration_readback_failed');
  }

  return res;
}

export async function snpGetToken(vendorId: string) {
  const data = (await getServiceInfo<StoredSnappCredentials>('snapp', 'token', vendorId)) ?? {};
  const token = typeof data.token === 'string' ? normalizeSnappToken(data.token) : '';
  const clientCodeSource = data.client_code ?? data.client_secret;
  const clientCode =
    typeof clientCodeSource === 'string' ? normalizeSnappClientCode(clientCodeSource) : '';

  if (!token || !clientCode) throw new Error('اطلاعات احراز هویت اسنپ یافت نشد.');

  return {
    'User-Agent': clientCode,
    Authorization: `Bearer ${token}`,
  };
}
