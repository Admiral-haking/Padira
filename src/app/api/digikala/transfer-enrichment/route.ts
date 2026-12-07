import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import {
  loadDigikalaTransferSourceSnapshot,
  sourceSnapshotVariantsToTransferRows,
} from '@/services/digikala/transfer-source-snapshot';
import {
  enrichDigikalaSnapshotWithAi,
  missingDigikalaAiFields,
  digikalaEnrichmentResponseStatus,
} from '@/services/digikala/transfer-ai-enrichment';
import { normalizeDigikalaCreationRules } from '@/services/digikala/creation-contract';
import { updateBackgroundRequestSnapshot } from '@/services/sync/background-request-service';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  await requirePermission(request, 'products:write');
  const body = await request.json().catch(() => null);
  const sourceVendorId = String(body?.sourceVendorId ?? '').trim();
  const targetVendorId = String(body?.targetVendorId ?? '').trim();
  const productId = String(body?.productId ?? body?.product_id ?? '').trim();
  if (!sourceVendorId || !targetVendorId || !/^\d+$/.test(productId))
    return NextResponse.json(
      {
        ok: false,
        code: 'TRANSFER_ENRICHMENT_INPUT_INVALID',
        error: 'مبدأ، مقصد و محصول معتبر لازم است.',
      },
      { status: 400 },
    );

  try {
    const loaded = await loadDigikalaTransferSourceSnapshot({ sourceVendorId, productId });
    const rules = normalizeDigikalaCreationRules(body?.rules ?? {});
    const missing = missingDigikalaAiFields({ snapshot: loaded.snapshot, rules });
    if (!missing.length) {
      return NextResponse.json({
        ok: true,
        aiUsed: false,
        sourceSnapshotId: loaded.snapshotId,
        sourceFingerprint: loaded.snapshot.fingerprint,
        snapshot: loaded.snapshot,
        variants: sourceSnapshotVariantsToTransferRows(loaded.snapshot),
        packageDimensions: loaded.snapshot.product.packageDimensions ?? {},
        provenance: [],
        issues: [],
      });
    }

    const merged = await enrichDigikalaSnapshotWithAi({
      snapshot: loaded.snapshot,
      rules,
      cacheKey:
        body?.refreshAi === true
          ? ''
          : `${loaded.snapshot.fingerprint}:${targetVendorId}:${JSON.stringify(rules)}`,
    });
    const validFields = merged.fields;
    const issues = merged.issues;
    const enrichedSnapshot = {
      ...loaded.snapshot,
      product: merged.product,
      variants: merged.variants,
      aiEnrichment: validFields,
      aiEnrichmentIssues: issues,
      aiEnrichmentFetchedAt: new Date().toISOString(),
    };
    await updateBackgroundRequestSnapshot({
      id: loaded.snapshotId,
      result: { snapshot: enrichedSnapshot, cached: false },
      status: 'succeeded',
      executor: 'deepseek-enrichment',
      error: issues.length ? 'برخی خروجی‌های AI نیازمند بررسی هستند.' : null,
    });
    return NextResponse.json(
      {
        ok: issues.length === 0,
        aiUsed: true,
        sourceSnapshotId: loaded.snapshotId,
        sourceFingerprint: loaded.snapshot.fingerprint,
        snapshot: enrichedSnapshot,
        variants: sourceSnapshotVariantsToTransferRows(enrichedSnapshot as any),
        packageDimensions: merged.product.packageDimensions ?? {},
        provenance: merged.provenance,
        issues,
      },
      { status: digikalaEnrichmentResponseStatus(issues) },
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: 'DIGIKALA_TRANSFER_ENRICHMENT_FAILED',
        error: error instanceof Error ? error.message : 'تکمیل فیلدهای انتقال ناموفق بود.',
      },
      { status: 502 },
    );
  }
}
