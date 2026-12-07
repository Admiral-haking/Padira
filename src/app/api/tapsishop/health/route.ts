import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import { getTapsiShopConfig, safeTapsiErrorMessage } from '@/tapsishop/auth';
import { getTapsiShopClient, TapsiShopError } from '@/tapsishop/client';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  await requirePermission(req, 'orders:read');
  const config = getTapsiShopConfig();
  if (!config.configured) {
    return NextResponse.json({
      platform: 'tapsishop',
      state: 'not_configured',
      configured: false,
      webhookConfigured: config.webhookConfigured,
      baseUrl: config.baseUrl,
    });
  }
  try {
    const response = await getTapsiShopClient().vendorInformation();
    return NextResponse.json({
      platform: 'tapsishop',
      state: response.success === true ? 'connected' : 'provider_error',
      configured: true,
      webhookConfigured: config.webhookConfigured,
      baseUrl: config.baseUrl,
      provider: response.data ?? null,
      messages: response.messages ?? [],
      observedAt: new Date().toISOString(),
    });
  } catch (error) {
    const status = error instanceof TapsiShopError ? error.status : 502;
    return NextResponse.json(
      {
        platform: 'tapsishop',
        state: status === 401 || status === 403 ? 'auth_failed' : 'unavailable',
        configured: true,
        webhookConfigured: config.webhookConfigured,
        baseUrl: config.baseUrl,
        error: safeTapsiErrorMessage(error),
      },
      { status: 200 },
    );
  }
}
