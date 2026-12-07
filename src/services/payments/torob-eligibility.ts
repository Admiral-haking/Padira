import { logErrorLater } from '@/observability/error-log';
import { getTorobEnv } from '@/services/payments/paymentConfig';
import { getTorobClient } from '@/services/payments/torobAdapter';
import { tomanToRial } from '@/services/payments/paymentUtils';
import type { TorobPayEligibilityResult } from '@/services/payments/paymentTypes';

const TOROB_MIN_AMOUNT_RIAL = 200_000;
const TOROB_MAX_AMOUNT_RIAL = 1_000_000_000;
const TOROB_ELIGIBILITY_TTL_MS = 5 * 60 * 1000;

type CacheEntry = { result: TorobPayEligibilityResult; expiresAt: number };
const eligibilityCache = new Map<string, CacheEntry>();

export async function checkTorobPayEligibilityForAmount(
  amountToman: number,
): Promise<TorobPayEligibilityResult> {
  if (!Number.isFinite(amountToman) || amountToman <= 0) {
    return { enabled: false, reason: 'invalid_amount' };
  }

  const amountRial = tomanToRial(amountToman);
  if (amountRial < TOROB_MIN_AMOUNT_RIAL || amountRial > TOROB_MAX_AMOUNT_RIAL) {
    return { enabled: false, reason: 'amount_out_of_range' };
  }

  const cacheKey = String(amountRial);
  const now = Date.now();
  const cached = eligibilityCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.result;

  try {
    const result = await getTorobClient(getTorobEnv()).checkEligibility(amountRial);
    const normalized: TorobPayEligibilityResult = result.eligible
      ? {
          enabled: true,
          title: result.title_message?.trim() || 'پرداخت اعتباری با ترب‌پی',
          description: result.description?.trim(),
        }
      : {
          enabled: false,
          reason: 'not_eligible',
          title: result.title_message?.trim(),
          description: result.description?.trim(),
        };
    eligibilityCache.set(cacheKey, {
      result: normalized,
      expiresAt: now + TOROB_ELIGIBILITY_TTL_MS,
    });
    return normalized;
  } catch (error) {
    logErrorLater({
      category: 'payment',
      source: 'torobpay.eligibility',
      error,
      level: 'warning',
      metadata: { amountToman, amountRial },
    });
    const result: TorobPayEligibilityResult = { enabled: false, reason: 'eligibility_failed' };
    eligibilityCache.set(cacheKey, { result, expiresAt: now + 30_000 });
    return result;
  }
}
