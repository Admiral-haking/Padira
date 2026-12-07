import type { NextRequest } from 'next/server';

import { SNAPPPAY_TOKEN_HEADER } from './constants';

/**
 * SnappPay's spec leaves authentication to the merchant ("اطلاعات مورد نیاز را
 * در Headers قرار دهید"), so the feed accepts a shared token we hand them.
 *
 * When `SNAPPPAY_FEED_TOKEN` is unset the feed stays open: it exposes only what
 * the storefront already shows publicly, and requiring a secret that nobody has
 * configured yet would just block onboarding. Set the env var to lock it down.
 */
export function isSnappPayRequestAuthorized(req: NextRequest): boolean {
  const expected = process.env.SNAPPPAY_FEED_TOKEN?.trim();
  if (!expected) return true;

  const headerToken = req.headers.get(SNAPPPAY_TOKEN_HEADER)?.trim();
  const bearer = req.headers.get('authorization')?.trim();
  const bearerToken = bearer?.toLowerCase().startsWith('bearer ')
    ? bearer.slice(7).trim()
    : undefined;

  return headerToken === expected || bearerToken === expected;
}
