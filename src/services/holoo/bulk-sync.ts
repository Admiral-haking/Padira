import { batchSyncProductsToHoloo, type HolooBatchProductItem } from '@/holoo';
import { syncInvoiceToHoloo } from '@/services/holoo/sync-invoice';
import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import ProductModel from '@/business/model-access/catalog/Product';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import ServiceInfoModel from '@/business/model-access/settings/serviceInfo';
import { connectMongoose } from '@/lib/mongoose';
import { holooVariantName } from '@/services/holoo/variant-name';
import { isPadiraSystemDisabled } from '@/config/padira';
import {
  getHolooSyncFailureNotes,
  holooRetryPolicy,
  shouldRetryHolooDocument,
} from '@/services/holoo/sync-failure-note';

const toRial = (toman: number) => Math.round((Number(toman) || 0) * 10);
const MAX_INVOICE_BATCH = 25;

export async function runSiteHolooProductBatch(payload: Record<string, unknown>) {
  if (isPadiraSystemDisabled('holoo')) {
    return { processed: 0, succeeded: 0, failed: 0, results: [], skipped: 'integration_disabled' };
  }
  await connectMongoose();
  let items: HolooBatchProductItem[] = [];
  if (Array.isArray(payload.items) && payload.items.length) {
    items = payload.items.map((value) => {
      const item = (value ?? {}) as Record<string, unknown>;
      return {
        ref: String(item.ref ?? item.barcode ?? ''),
        barcode: String(item.barcode ?? '').trim(),
        name: String(item.name ?? '').trim(),
        sellprice: Number(item.sellprice) || undefined,
        few: item.few === undefined ? undefined : Number(item.few) || 0,
        erpcode: item.erpcode ? String(item.erpcode).trim() : undefined,
      };
    });
  } else {
    const status = String(payload.status ?? 'all');
    const filter = ['active', 'draft', 'archived'].includes(status) ? { status } : {};
    const limit = Math.min(5000, Math.max(1, Number(payload.limit) || 500));
    const skip = Math.max(0, Number(payload.skip) || 0);
    const products = await ProductModel.find(
      { ...filter, 'variants.barcode': { $exists: true, $ne: '' } },
      {
        title: 1,
        'variants.barcode': 1,
        'variants.sku': 1,
        'variants.price': 1,
        'variants.inventory': 1,
        'variants.attributeValues': 1,
      },
    )
      .skip(skip)
      .limit(limit)
      .lean();
    for (const product of products as unknown as Array<Record<string, any>>) {
      for (const variant of product.variants ?? []) {
        const barcode = String(variant?.barcode ?? '').trim();
        if (!barcode) continue;
        items.push({
          ref: String(variant?.sku ?? barcode),
          barcode,
          name: holooVariantName(String(product.title ?? ''), variant),
          sellprice: toRial(Number(variant?.price?.amount ?? 0)),
        });
      }
    }
  }
  if (!items.length) return { processed: 0, succeeded: 0, failed: 0, results: [] };
  const report = await batchSyncProductsToHoloo(items);
  const writes = report.results.flatMap((result, index) => {
    const item = items[index];
    if (!result.ok || !item?.ref) return [];
    return ['sku:' + item.ref, 'barcode:' + item.barcode].map((id) => ({
      updateOne: {
        filter: { service: 'holoo', id: `product:${id}`, vendorId: HOLOO_CONNECTION_ID },
        update: { $set: { data: { erpcode: result.erpcode } } },
        upsert: true,
      },
    }));
  });
  if (writes.length) await ServiceInfoModel.bulkWrite(writes);
  return report;
}

const ids = (value: unknown, max = 500) =>
  Array.isArray(value)
    ? Array.from(
        new Set(
          value
            .map(String)
            .map((x) => x.trim())
            .filter(Boolean),
        ),
      ).slice(0, max)
    : [];

export async function runSiteHolooInvoiceBulk(payload: Record<string, unknown>) {
  if (isPadiraSystemDisabled('holoo')) {
    return { processed: 0, succeeded: 0, results: [], done: true, skipped: 'integration_disabled' };
  }
  await connectMongoose();
  let invoiceIds = ids(payload.invoiceIds, MAX_INVOICE_BATCH);
  const excluded = ids(payload.excludeInvoiceIds);
  if (!invoiceIds.length) {
    const markers = await ServiceInfoModel.find(
      { service: 'holoo', id: { $regex: '^invoice:' }, vendorId: HOLOO_CONNECTION_ID },
      { id: 1, data: 1 },
    ).lean();
    const blocked = markers
      .filter((m: any) => m.data?.erpcode || m.data?.skipped || m.data?.conflict)
      .map((m: any) => String(m.id ?? '').replace(/^invoice:/, ''));
    const notes = await getHolooSyncFailureNotes();
    const policy = holooRetryPolicy();
    const now = Date.now();
    const rows = await InvoiceModel.find({
      status: 'paid',
      number: { $nin: blocked },
      ...(excluded.length ? { _id: { $nin: excluded } } : {}),
    })
      .sort({
        createdAt: payload.order === 'desc' ? -1 : 1,
        _id: payload.order === 'desc' ? -1 : 1,
      })
      .limit(5000)
      .select('_id number')
      .lean();
    invoiceIds = rows
      .filter(
        (row: any) =>
          shouldRetryHolooDocument(
            notes.get(`invoice:${String(row.number ?? '').trim()}`),
            now,
            policy,
          ).retry,
      )
      .slice(0, MAX_INVOICE_BATCH)
      .map((row: any) => String(row._id));
  }
  const results: Array<Record<string, unknown>> = [];
  let succeeded = 0;
  for (const id of invoiceIds) {
    try {
      const result = await syncInvoiceToHoloo(id);
      if (result.ok) succeeded += 1;
      results.push({ id, ...result });
    } catch (error) {
      results.push({ id, ok: false, skipped: error instanceof Error ? error.message : 'error' });
    }
  }
  return { processed: invoiceIds.length, succeeded, results, done: invoiceIds.length === 0 };
}
