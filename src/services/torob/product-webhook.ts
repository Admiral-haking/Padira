import ProductModel from '@/business/model-access/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { resolveSiteBaseUrl } from '@/seo/utils/url';
import { axiosRequest } from '@/utils/axios-request';
import { TOROB_PRODUCT_WEBHOOK_URL } from './constants';
import { getTorobProductPageUrl, toTorobStringId } from './product-feed';

const MAX_ITEMS_PER_REQUEST = 100;
const TOROB_WEBHOOK_MIN_INTERVAL_MS = 3100;

function wait(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export type TorobWebhookItem = {
  page_url: string;
  page_unique: string;
};

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export async function buildTorobWebhookItems(productIds: string[]): Promise<TorobWebhookItem[]> {
  await connectMongoose();
  const baseUrl = resolveSiteBaseUrl();
  const products = await ProductModel.find(
    { _id: { $in: productIds }, status: 'active' },
    { slug: 1 },
  )
    .lean()
    .exec();

  return products
    .map((product) => {
      const productId = toTorobStringId(product._id);
      const slug = typeof product.slug === 'string' ? product.slug : '';
      if (!productId || !slug) return null;
      return {
        page_unique: productId,
        page_url: getTorobProductPageUrl(slug, baseUrl),
      };
    })
    .filter((item): item is TorobWebhookItem => Boolean(item));
}

export async function notifyTorobProductWebhook(items: TorobWebhookItem[]): Promise<number> {
  const token = process.env.TOROB_PRODUCT_WEBHOOK_TOKEN?.trim();
  if (!token) {
    throw new Error('TOROB_PRODUCT_WEBHOOK_TOKEN is not configured');
  }

  let sent = 0;
  const batches = chunk(items, MAX_ITEMS_PER_REQUEST);
  for (let index = 0; index < batches.length; index++) {
    const batch = batches[index];
    if (batch.length === 0) continue;
    const response = await axiosRequest(TOROB_PRODUCT_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ items: batch }),
    });

    if (!response.ok) {
      const message = await response.text().catch(() => response.statusText);
      throw new Error(`torob_webhook_failed:${response.status}:${message.slice(0, 300)}`);
    }

    sent += batch.length;
    if (index < batches.length - 1) await wait(TOROB_WEBHOOK_MIN_INTERVAL_MS);
  }

  return sent;
}
