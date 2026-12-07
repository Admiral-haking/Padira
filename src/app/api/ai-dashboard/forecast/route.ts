import { NextRequest, NextResponse } from 'next/server';
import { axiosRequest } from '@/utils/axios-request';
import { aiIntegrationUrl } from '@/lib/ai-integration-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Order = { status?: string; createdAt?: string; totals?: { grandTotal?: number } };

export async function GET(request: NextRequest) {
  const key = process.env.AI_INTEGRATION_API_KEY;
  if (!key || process.env.AI_INTEGRATION_ENABLED === 'false') {
    return NextResponse.json({ error: 'integration_not_configured' }, { status: 503 });
  }
  const rawHorizon = Number(new URL(request.url).searchParams.get('horizon') ?? 30);
  const horizon = Number.isFinite(rawHorizon)
    ? Math.min(90, Math.max(1, Math.floor(rawHorizon)))
    : 30;
  try {
    const response = await axiosRequest(aiIntegrationUrl('resources/orders?limit=100'), {
      headers: { 'x-integration-api-key': key, accept: 'application/json' },
    });
    if (!response.ok)
      return NextResponse.json({ error: 'orders_source_unavailable' }, { status: 502 });
    const payload = (await response.json()) as { data?: Order[] };
    const paid = (payload.data ?? []).filter((order) =>
      ['paid', 'paid_confirmed', 'completed', 'delivered'].includes(
        String(order.status ?? '').toLowerCase(),
      ),
    );
    const byDay = new Map<string, number>();
    for (const order of paid) {
      const day = order.createdAt?.slice(0, 10);
      if (day) byDay.set(day, (byDay.get(day) ?? 0) + Number(order.totals?.grandTotal ?? 0));
    }
    const historical = [...byDay.entries()].sort(([left], [right]) => left.localeCompare(right));
    const recent = historical.slice(-7).map(([, value]) => value);
    const fallback = recent.length
      ? recent.reduce((sum, value) => sum + value, 0) / recent.length
      : 0;
    const forecast = Array.from({ length: horizon }, (_, index) => {
      const date = new Date();
      date.setUTCDate(date.getUTCDate() + index + 1);
      return {
        date: date.toISOString().slice(0, 10),
        predictedSales: Math.round(recent[index % Math.max(recent.length, 1)] ?? fallback),
      };
    });
    return NextResponse.json(
      { ok: true, model: 'seasonal-naive-v1', horizon, currency: 'IRR', historical, forecast },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'forecast_failed' }, { status: 502 });
  }
}
