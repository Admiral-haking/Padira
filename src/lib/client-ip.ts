import type { NextRequest } from 'next/server';

/**
 * Trustworthy client IP for rate-limiting and audit logging.
 *
 * Our nginx edge sets `X-Real-IP $remote_addr` (the real TCP peer — a value the
 * remote client cannot forge) and builds `X-Forwarded-For` with
 * `$proxy_add_x_forwarded_for`, i.e. "<whatever the client sent>, $remote_addr".
 * The genuine client IP is therefore the value nginx itself contributes: the
 * `X-Real-IP` header, or equivalently the LAST hop of `X-Forwarded-For`.
 *
 * A remote attacker fully controls the *earlier* XFF hops, so the old
 * `xff.split(',')[0]` (the FIRST hop) was attacker-controlled — sending a random
 * `X-Forwarded-For` header handed out a fresh rate-limit bucket every request and
 * defeated the limiter entirely. This helper never trusts that first hop.
 *
 * Precedence: X-Real-IP (nginx-set) → last XFF hop (nginx-appended) → 'unknown'.
 *
 * Assumes nginx is the immediate upstream of the app (it is — the app binds
 * 127.0.0.1:3000 and only nginx proxies to it). If a CDN such as Cloudflare is
 * ever placed in front of nginx, enable nginx's realip module so `$remote_addr`
 * resolves to the true client before this value is derived.
 */
export function getClientIp(req: NextRequest): string {
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const hops = xff
      .split(',')
      .map((hop) => hop.trim())
      .filter(Boolean);
    const lastHop = hops[hops.length - 1];
    if (lastHop) return lastHop;
  }

  return 'unknown';
}
