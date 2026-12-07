import { getSnappPayClient } from '@/services/payments/snapppayAdapter';
import { logErrorLater } from '@/observability/error-log';
import type { SnappPayEligibilityResult } from '@/services/payments/paymentTypes';
import { getSnappPayEnv } from '@/services/payments/paymentConfig';
import { tomanToRial } from '@/services/payments/paymentUtils';
import { getSnappPayPaymentMethodTypes } from '@/services/payments/payment-resolvers';

type SnappPayEligibilityCacheEntry = {
  result: SnappPayEligibilityResult;
  expiresAt: number;
};

const snapppayEligibilityCache = new Map<string, SnappPayEligibilityCacheEntry>();
const SNAPPPAY_ELIGIBILITY_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const SNAPPPAY_ELIGIBILITY_STALE_TTL_MS = 60 * 60 * 1000; // 1 hour

function buildSnappPayEligibilityCacheKey(amountToman: number, paymentMethodTypes?: string[]) {
  const normalizedAmount = Math.max(0, Math.floor(amountToman));
  const normalizedMethods = (paymentMethodTypes ?? [])
    .map((item) => item.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(',');

  return String(normalizedAmount).concat(':', normalizedMethods);
}

export async function checkSnappPayEligibilityForAmount(
  amountToman: number,
): Promise<SnappPayEligibilityResult> {
  if (amountToman <= 0) {
    return { enabled: false, reason: 'invalid_amount' };
  }

  const paymentMethodTypes = getSnappPayPaymentMethodTypes();
  const cacheKey = buildSnappPayEligibilityCacheKey(amountToman, paymentMethodTypes);
  const now = Date.now();
  const cached = snapppayEligibilityCache.get(cacheKey);
  if (cached && now < cached.expiresAt) {
    return cached.result;
  }

  try {
    const env = getSnappPayEnv();
    const client = getSnappPayClient(env);

    // The staging gateway occasionally 5xx/times out; retry a couple of times so
    // a transient blip doesn't hide the SnappPay option.
    let result: Awaited<ReturnType<typeof client.checkEligibility>> | undefined;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        result = await client.checkEligibility(tomanToRial(amountToman), paymentMethodTypes);
        break;
      } catch (err) {
        lastErr = err;
        const status = Number((err as { status?: number })?.status) || 0;
        const transient = status >= 500 || status === 0 || status === 429;
        if (!transient || attempt === 2) throw err;
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
    if (!result) throw lastErr ?? new Error('snapppay_eligibility_no_result');

    if (!result.eligible) {
      const cachedResult: SnappPayEligibilityResult = { enabled: false, reason: 'not_eligible' };
      snapppayEligibilityCache.set(cacheKey, {
        result: cachedResult,
        expiresAt: now + SNAPPPAY_ELIGIBILITY_CACHE_TTL_MS,
      });
      return cachedResult;
    }

    const cachedResult: SnappPayEligibilityResult = {
      enabled: true,
      title: (result.title_message ?? result.titleMessage ?? result.title ?? 'اسنپ‌پی').trim(),
      description: (result.description ?? '').trim(),
    };
    snapppayEligibilityCache.set(cacheKey, {
      result: cachedResult,
      expiresAt: now + SNAPPPAY_ELIGIBILITY_CACHE_TTL_MS,
    });
    return cachedResult;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes('snapppay credentials are not configured')
    ) {
      return { enabled: false, reason: 'credentials_missing' };
    }

    if (cached && now < cached.expiresAt + SNAPPPAY_ELIGIBILITY_STALE_TTL_MS) {
      return cached.result;
    }

    // A gateway 5xx / timeout is external and transient (the SnappPay option just
    // hides for this render) — log concisely at warn, not a full error dump.
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`SnappPay eligibility unavailable: ${msg}`);
    logErrorLater({
      category: 'payment',
      source: 'snapppay.eligibility',
      error,
      level: 'warning',
      metadata: { amountToman },
    });
    const cachedResult: SnappPayEligibilityResult = {
      enabled: false,
      reason: 'eligibility_failed',
    };
    snapppayEligibilityCache.set(cacheKey, {
      result: cachedResult,
      expiresAt: now + SNAPPPAY_ELIGIBILITY_CACHE_TTL_MS,
    });
    return cachedResult;
  }
}
