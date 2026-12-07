import BslVariantModel from '@/models/basalaam/variants';
import { bslApiRoutes, BSL_PRODUCT_STATUS } from '@/basalaam/constants/route';
import { Get, PATCH } from '@/services/http/client';
import { executeMarketplaceMutation } from '@/services/marketplace/adapter-contract';
import { bslBearerHeader } from './auth';

export const BSL_ARCHIVE_STATUS = BSL_PRODUCT_STATUS.UNPUBLISHED;

export type BasalamArchiveSourceRow = {
  bslProductId: number;
  bslVariantId?: number | null;
  displayName?: string;
  barcode?: string;
};

export type BasalamArchivePlanItem = {
  bslProductId: number;
  displayName: string;
  barcode: string;
  variantCount: number;
};

export function buildBasalamArchivePlan(rows: BasalamArchiveSourceRow[]): BasalamArchivePlanItem[] {
  const byProduct = new Map<number, BasalamArchivePlanItem>();
  for (const row of rows) {
    const bslProductId = Number(row.bslProductId);
    if (!Number.isInteger(bslProductId) || bslProductId <= 0) continue;
    const current = byProduct.get(bslProductId);
    if (current) {
      current.variantCount += 1;
      if (!current.barcode && row.barcode) current.barcode = String(row.barcode);
      if (!current.displayName && row.displayName) current.displayName = String(row.displayName);
      continue;
    }
    byProduct.set(bslProductId, {
      bslProductId,
      displayName: String(row.displayName ?? ''),
      barcode: String(row.barcode ?? ''),
      variantCount: 1,
    });
  }
  return [...byProduct.values()];
}

/** Extract a numeric product status from the different response envelopes used by Basalam. */
export function extractBasalamProductStatus(value: unknown): number | undefined {
  const visited = new Set<object>();
  const walk = (candidate: unknown, depth: number): number | undefined => {
    if (depth > 6 || candidate == null) return undefined;
    if (typeof candidate === 'number' && Number.isFinite(candidate)) return candidate;
    if (typeof candidate === 'string' && /^\d+$/.test(candidate.trim())) {
      return Number(candidate.trim());
    }
    if (typeof candidate !== 'object') return undefined;
    const object = candidate as Record<string, unknown>;
    if (visited.has(object)) return undefined;
    visited.add(object);

    for (const key of ['value', 'key']) {
      const direct = object[key];
      const found = walk(direct, depth + 1);
      if (found !== undefined) return found;
    }
    for (const key of ['status', 'status_id', 'statusId']) {
      const statusValue = object[key];
      if (statusValue && typeof statusValue === 'object') {
        const statusObject = statusValue as Record<string, unknown>;
        for (const statusKey of ['value', 'id', 'key']) {
          const found = walk(statusObject[statusKey], depth + 1);
          if (found !== undefined) return found;
        }
      }
      const found = walk(statusValue, depth + 1);
      if (found !== undefined) return found;
    }
    for (const key of ['data', 'result', 'product', 'products', 'items']) {
      const child = object[key];
      if (Array.isArray(child)) {
        for (const item of child) {
          const found = walk(item, depth + 1);
          if (found !== undefined) return found;
        }
      } else {
        const found = walk(child, depth + 1);
        if (found !== undefined) return found;
      }
    }
    return undefined;
  };
  return walk(value, 0);
}

export type BasalamArchiveProgress = {
  considered: number;
  processed: number;
  archived: number;
  errorCount: number;
};

export type BasalamArchiveResult = {
  dryRun: boolean;
  considered: number;
  processed: number;
  archived: number;
  errors: Array<{ bslProductId: number; barcode: string; reason: string }>;
  plan: BasalamArchivePlanItem[];
};

type ArchiveItem = BasalamArchivePlanItem;

function providerFailure(value: any): string {
  return String(
    value?.data?.messages?.[0]?.message ??
      value?.data?.detail ??
      value?.data?.message ??
      value?.messages?.[0]?.message ??
      value?.detail ??
      value?.message ??
      value?.error_message ??
      value?.error ??
      'نامشخص',
  );
}

function responseItems(value: any): any[] {
  if (Array.isArray(value)) return value;
  for (const key of ['data', 'products', 'result', 'items']) {
    if (Array.isArray(value?.[key])) return value[key];
  }
  return [];
}

function isProductError(value: any): boolean {
  return value?.has_error === true || value?.hasError === true || value?.error === true;
}

/**
 * Archive one or many cached Basalam products through the durable site/worker
 * boundary. Preview uses only the local linkage cache; apply uses the official
 * bulk endpoint and confirms every product through a read-back.
 */
export async function archiveBasalamProducts(
  vendorId: string,
  productIds?: number[],
  dryRun = false,
  onProgress?: (progress: BasalamArchiveProgress) => void,
): Promise<BasalamArchiveResult> {
  const normalizedIds = [...new Set((productIds ?? []).map(Number))].filter(
    (id) => Number.isInteger(id) && id > 0,
  );
  const filter = normalizedIds.length
    ? { vendorId, bslProductId: { $in: normalizedIds } }
    : { vendorId };
  const rows = await BslVariantModel.find(filter).lean();
  const plan = buildBasalamArchivePlan(
    rows.map((row) => ({
      bslProductId: row.bslProductId,
      bslVariantId: row.bslVariantId,
      displayName: row.displayName,
      barcode: row.barcode,
    })),
  );
  const result: BasalamArchiveResult = {
    dryRun,
    considered: plan.length,
    processed: 0,
    archived: 0,
    errors: [],
    plan,
  };
  const emit = () =>
    onProgress?.({
      considered: result.considered,
      processed: result.processed,
      archived: result.archived,
      errorCount: result.errors.length,
    });

  if (dryRun) {
    emit();
    return result;
  }

  const { headers, vendor_id } = await bslBearerHeader(vendorId);
  const CHUNK_SIZE = 50;
  for (let start = 0; start < plan.length; start += CHUNK_SIZE) {
    const chunk: ArchiveItem[] = plan.slice(start, start + CHUNK_SIZE);
    const data = chunk.map(({ bslProductId }) => ({
      id: bslProductId,
      status: BSL_ARCHIVE_STATUS,
    }));
    let response: any;
    try {
      response = (
        await executeMarketplaceMutation({
          execute: () => PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers),
          attempts: 3,
          baseDelayMs: 1_000,
        })
      ).response;
    } catch (error: any) {
      for (const item of chunk) {
        result.errors.push({
          bslProductId: item.bslProductId,
          barcode: item.barcode,
          reason: `بایگانی باسلام ناموفق (${error?.status ?? 'transport'}): ${providerFailure(error)}`,
        });
      }
      result.processed += chunk.length;
      emit();
      continue;
    }

    const failedById = new Map<number, string>();
    for (const item of responseItems(response)) {
      if (isProductError(item)) {
        const id = Number(item?.id ?? item?.product_id);
        if (Number.isInteger(id)) failedById.set(id, providerFailure(item));
      }
    }

    for (const item of chunk) {
      const failure = failedById.get(item.bslProductId);
      if (failure) {
        result.errors.push({
          bslProductId: item.bslProductId,
          barcode: item.barcode,
          reason: `باسلام رد کرد: ${failure}`,
        });
        result.processed += 1;
        continue;
      }
      try {
        const live = await Get<any>(bslApiRoutes.product(item.bslProductId), headers);
        const observed = extractBasalamProductStatus(live);
        if (observed !== BSL_ARCHIVE_STATUS) {
          throw new Error(
            `basalam_archive_readback_mismatch:${item.bslProductId}:${BSL_ARCHIVE_STATUS}:${observed ?? 'missing'}`,
          );
        }
        result.archived += 1;
      } catch (error: any) {
        result.errors.push({
          bslProductId: item.bslProductId,
          barcode: item.barcode,
          reason: `بایگانی ثبت شد اما read-back تأیید نشد: ${error?.message ?? error}`,
        });
      }
      result.processed += 1;
    }
    emit();
    if (start + CHUNK_SIZE < plan.length) await new Promise((resolve) => setTimeout(resolve, 300));
  }
  emit();
  return result;
}
