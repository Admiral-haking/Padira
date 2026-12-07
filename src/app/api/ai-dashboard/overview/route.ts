import { NextResponse } from 'next/server';
import { axiosRequest } from '@/utils/axios-request';
import { InvoiceModel } from '@/services/integrations/ai-data';
import { connectMongoose } from '@/lib/mongoose';
import { currentSiteKey } from '@/services/settings/siteScope';
import { aiIntegrationUrl } from '@/lib/ai-integration-url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type ApiEnvelope<T> = { data?: T[] };
type Order = {
  status?: string;
  createdAt?: string;
  totals?: { grandTotal?: number };
  lines?: Array<{ productId?: string; lineTotal?: number }>;
};
type Inventory = { quantity?: number; reservations?: Record<string, number> };
type Product = { sourceRecordId?: string; title?: string; categories?: string[] };
type Category = { sourceRecordId?: string; name?: string };

async function readResource<T>(path: string, key: string): Promise<T[]> {
  const response = await axiosRequest(aiIntegrationUrl(path), {
    headers: { 'x-integration-api-key': key, accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`integration_${response.status}`);
  const payload = (await response.json()) as ApiEnvelope<T>;
  return Array.isArray(payload.data) ? payload.data : [];
}

export async function GET() {
  const key = process.env.AI_INTEGRATION_API_KEY;
  if (!key || process.env.AI_INTEGRATION_ENABLED === 'false') {
    return NextResponse.json({ error: 'integration_not_configured' }, { status: 503 });
  }

  try {
    const [orders, inventory, products, categories] = await Promise.all([
      readResource<Order>('resources/orders?limit=100', key),
      readResource<Inventory>('resources/inventory?limit=100', key),
      readResource<Product>('resources/products?limit=100', key),
      readResource<Category>('resources/categories?limit=100', key),
    ]);
    await connectMongoose();
    const customerIds = await InvoiceModel.distinct('userId', {
      site: currentSiteKey(),
      userId: { $ne: null },
    });
    const paidOrders = orders.filter((order) =>
      ['paid', 'paid_confirmed', 'completed', 'delivered'].includes(
        String(order.status ?? '').toLowerCase(),
      ),
    );
    const salesByDay = new Map<string, number>();
    for (const order of paidOrders) {
      const day = order.createdAt?.slice(0, 10);
      if (day)
        salesByDay.set(day, (salesByDay.get(day) ?? 0) + Number(order.totals?.grandTotal ?? 0));
    }
    const reserved = inventory.reduce(
      (total, item) =>
        total +
        Object.values(item.reservations ?? {}).reduce((sum, value) => sum + Number(value || 0), 0),
      0,
    );
    const quantity = inventory.reduce((total, item) => total + Number(item.quantity ?? 0), 0);
    const categoryNames = new Map(
      categories.map((category) => [String(category.sourceRecordId), category.name ?? 'بدون نام']),
    );
    const productCategories = new Map(
      products.map((product) => [String(product.sourceRecordId), product.categories ?? []]),
    );
    const categorySales = new Map<string, number>();
    for (const order of paidOrders) {
      for (const line of order.lines ?? []) {
        const categoriesForProduct = productCategories.get(String(line.productId)) ?? [];
        for (const categoryId of categoriesForProduct) {
          categorySales.set(
            categoryId,
            (categorySales.get(categoryId) ?? 0) + Number(line.lineTotal ?? 0),
          );
        }
      }
    }
    return NextResponse.json(
      {
        ok: true,
        source: 'padira-site-integration-api',
        generatedAt: new Date().toISOString(),
        orders: { total: orders.length, paid: paidOrders.length },
        customers: { distinctWithOrders: customerIds.length },
        sales: {
          total: paidOrders.reduce((sum, order) => sum + Number(order.totals?.grandTotal ?? 0), 0),
          byDay: Object.fromEntries(salesByDay),
        },
        inventory: {
          variants: inventory.length,
          quantity,
          reserved,
          sellable: quantity - reserved,
        },
        categories: [...categorySales.entries()]
          .map(([id, revenue]) => ({ id, name: categoryNames.get(id) ?? 'بدون نام', revenue }))
          .sort((left, right) => right.revenue - left.revenue),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'integration_request_failed';
    return NextResponse.json(
      { error: 'integration_request_failed', detail: message },
      { status: 502 },
    );
  }
}
