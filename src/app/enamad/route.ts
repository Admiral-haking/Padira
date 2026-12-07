import { NextResponse } from 'next/server';

import { axiosRequest } from '@/utils/axios-request';
import { getSiteInfo } from '@/services/settings/settingsService';
const ONE_DAY_SECONDS = 60 * 60 * 24;
const ONE_WEEK_SECONDS = ONE_DAY_SECONDS * 7;
/** Long enough for a healthy round trip, short enough that nobody waits on it. */
const UPSTREAM_TIMEOUT_MS = 4000;

export async function GET() {
  try {
    const siteInfo = await getSiteInfo();
    const logoUrl =
      (siteInfo?.customData as Record<string, unknown> | undefined)?.enamadLogoUrl ||
      'https://trustseal.enamad.ir/logo.aspx?id=646915&Code=v64cvBncsm6yLoVWsUcpvPP9gLdKSdeo';
    if (typeof logoUrl !== 'string' || !/^https?:\/\//i.test(logoUrl.trim())) {
      return new NextResponse(null, { status: 404 });
    }
    const upstream = await axiosRequest(logoUrl.trim(), {
      next: { revalidate: ONE_DAY_SECONDS },
      // Keep the footer waiting on Enamad only briefly. The route intentionally
      // returns no local placeholder: the trust badge must be the official badge.
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
    if (!upstream.ok) return new NextResponse(null, { status: upstream.status });

    const body = await upstream.arrayBuffer();
    if (body.byteLength === 0) return new NextResponse(null, { status: 502 });

    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': upstream.headers.get('content-type') || 'image/png',
        'Cache-Control':
          'public, max-age=' +
          ONE_DAY_SECONDS +
          ', s-maxage=' +
          ONE_DAY_SECONDS +
          ', stale-while-revalidate=' +
          ONE_WEEK_SECONDS,
      },
    });
  } catch {
    return new NextResponse(null, { status: 504 });
  }
}
