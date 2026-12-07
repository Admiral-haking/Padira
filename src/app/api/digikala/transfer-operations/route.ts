import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import {
  createDigikalaTransferOperation,
  getDigikalaTransferOperation,
} from '@/services/digikala/transfer-operation';
import type { DigikalaTransferPreflight } from '@/services/digikala/transfer-operation-contract';
import { resolveDigikalaTransferSiteBaseUrl } from '@/services/digikala/transfer-job-payload';
import {
  mergeDigikalaTransferVariantOverride,
  normalizeDigikalaTransferVariants,
} from '@/services/digikala/transfer-payload';
import { standaloneSyncWorkerEnabled } from '@/services/sync/worker-control-client';
import { axiosRequest } from '@/utils/axios-request';
import {
  loadDigikalaTransferSourceSnapshot,
  sourceSnapshotVariantsToTransferRows,
} from '@/services/digikala/transfer-source-snapshot';
import { planDigikalaTransfer } from '@/services/digikala/transfer-planner';
import { normalizeDigikalaCreationRules } from '@/services/digikala/creation-contract';
import { enrichDigikalaSnapshotWithAi } from '@/services/digikala/transfer-ai-enrichment';
import { mergeDigikalaEnrichedVariants } from '@/services/digikala/bulk-transfer-size-guide';
import { updateBackgroundRequestSnapshot } from '@/services/sync/background-request-service';

export const runtime = 'nodejs';

function normalizedPreflight(value: Record<string, any>): DigikalaTransferPreflight {
  const rules = value.creationRules ?? {};
  const warning =
    value.creationRulesWarning ||
    (value.canSell !== true ? 'مجوز فروش مقصد به‌صورت قطعی تأیید نشد.' : '') ||
    (!value.creationRules || !rules.variantTheme ? 'قوانین ساخت واریانت مقصد کامل نیست.' : '');
  return {
    checkedAt: new Date().toISOString(),
    canSell: value.canSell === true,
    variantTheme: String(rules.variantTheme ?? 'no_color_no_size'),
    themes: Array.isArray(rules.themes) ? rules.themes : [],
    ...(value.creationRulesDeferred === true ? { rulesDeferredUntilAssignment: true } : {}),
    sizeGuide: {
      required: rules.sizeGuide?.required === true,
      fields: Array.isArray(rules.sizeGuide?.fields) ? rules.sizeGuide.fields : [],
    },
    ...(warning ? { warning: String(warning).slice(0, 500) } : {}),
  };
}

export async function GET(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const id = String(req.nextUrl.searchParams.get('id') ?? '').trim();
  if (!id) return NextResponse.json({ error: 'operation id لازم است' }, { status: 400 });
  const operation = await getDigikalaTransferOperation(id);
  const headers = {
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    Pragma: 'no-cache',
  };
  return operation
    ? NextResponse.json({ ok: true, operation }, { headers })
    : NextResponse.json({ error: 'عملیات انتقال پیدا نشد' }, { status: 404, headers });
}

export async function POST(req: NextRequest) {
  const actor = await requirePermission(req, 'products:write');
  if (!standaloneSyncWorkerEnabled())
    return NextResponse.json(
      { error: 'Worker انتقال در دسترس نیست.', code: 'TRANSFER_WORKER_UNAVAILABLE' },
      { status: 503 },
    );
  const body = await req.json().catch(() => null);
  const sourceVendorId = String(body?.sourceVendorId ?? '').trim();
  const targetVendorId = String(body?.targetVendorId ?? '').trim();
  const productId = String(body?.product_id ?? '').trim();
  let variants = Array.isArray(body?.variants)
    ? normalizeDigikalaTransferVariants(body.variants)
    : [];
  const packageDimensions =
    body?.packageDimensions && typeof body.packageDimensions === 'object'
      ? (body.packageDimensions as Record<string, unknown>)
      : undefined;
  if (!targetVendorId || !/^\d+$/.test(productId) || !variants.length)
    return NextResponse.json(
      { error: 'targetVendorId، product_id و variants لازم است' },
      { status: 400 },
    );

  let sourceSnapshotId: string | undefined;
  let sourceFingerprint: string | undefined;
  if (sourceVendorId) {
    try {
      let snapshot = await loadDigikalaTransferSourceSnapshot({
        sourceVendorId,
        productId,
      });
      // A snapshot created before seller/detail enrichment may remain valid in
      // the TTL cache while still lacking identities needed by the target.
      // Refresh only this incomplete case; complete snapshots retain the
      // normal cache/coalescing path and do not add provider traffic.
      const presence = snapshot.snapshot.fieldPresence ?? {};
      const sourceIdentityIncomplete = ['supplier_code', 'color', 'size'].some(
        (field) => presence[field] !== 'present',
      );
      if (snapshot.cached && sourceIdentityIncomplete) {
        snapshot = await loadDigikalaTransferSourceSnapshot({
          sourceVendorId,
          productId,
          forceRefresh: true,
        });
      }
      sourceSnapshotId = snapshot.snapshotId;
      sourceFingerprint = snapshot.snapshot.fingerprint;
      const sourceRows = sourceSnapshotVariantsToTransferRows(snapshot.snapshot);
      const overrides = new Map(
        variants.map((row) => [
          String(row.product_variant_id ?? row.supplier_code ?? '').trim(),
          row,
        ]),
      );
      const requestedKeys = new Set(
        variants
          .map((row) => String(row.product_variant_id ?? row.supplier_code ?? '').trim())
          .filter(Boolean),
      );
      const selectedSourceRows = sourceRows.filter((sourceRow) =>
        requestedKeys.has(
          String(sourceRow.product_variant_id ?? sourceRow.supplier_code ?? '').trim(),
        ),
      );
      if (selectedSourceRows.length !== requestedKeys.size) {
        return NextResponse.json(
          {
            ok: false,
            code: 'DIGIKALA_SOURCE_VARIANT_NOT_FOUND',
            error:
              'یکی از واریانت‌های انتخاب‌شده در snapshot مبدأ پیدا نشد؛ دوباره دادهٔ مبدأ را بخوانید.',
          },
          { status: 422 },
        );
      }
      // The snapshot is the source of truth, but a single transfer may contain
      // a selected subset. Do not silently expand that request to every source
      // variant; bulk callers already send all selected rows explicitly.
      variants = normalizeDigikalaTransferVariants(
        selectedSourceRows.map((sourceRow) => {
          const key = String(sourceRow.product_variant_id ?? sourceRow.supplier_code ?? '').trim();
          return mergeDigikalaTransferVariantOverride(sourceRow, overrides.get(key));
        }),
      );
    } catch (error) {
      return NextResponse.json(
        {
          ok: false,
          code: 'DIGIKALA_SOURCE_SNAPSHOT_FAILED',
          error: error instanceof Error ? error.message : 'خواندن کامل دادهٔ مبدأ ناموفق بود',
        },
        { status: 502 },
      );
    }
  }

  const siteBaseUrl = resolveDigikalaTransferSiteBaseUrl(
    req.nextUrl.origin,
    process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '',
  );
  if (!siteBaseUrl)
    return NextResponse.json(
      { error: 'آدرس callback سایت تنظیم نشده است.', code: 'TRANSFER_SITE_URL_MISSING' },
      { status: 503 },
    );

  const previewResponse = await axiosRequest(`${siteBaseUrl}/api/digikala/become-seller`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sync-Worker-Key': String(process.env.SYNC_WORKER_CONTROL_API_KEY ?? ''),
    },
    body: JSON.stringify({ targetVendorId, product_id: productId, step: 'preview' }),
    timeoutMs: 60_000,
  });
  const previewBody = (await previewResponse.json().catch(() => ({}))) as Record<string, any>;
  if (!previewResponse.ok)
    return NextResponse.json(
      {
        error: String(previewBody.error ?? 'قوانین مقصد خوانده نشد.'),
        code: 'TRANSFER_PREFLIGHT_FAILED',
      },
      { status: previewResponse.status },
    );
  const preflight = normalizedPreflight(previewBody);
  if (sourceVendorId && sourceSnapshotId) {
    const snapshot = await loadDigikalaTransferSourceSnapshot({ sourceVendorId, productId });
    let effectiveSnapshot = snapshot.snapshot;
    try {
      const enrichment = await enrichDigikalaSnapshotWithAi({
        snapshot: effectiveSnapshot,
        rules: normalizeDigikalaCreationRules(previewBody.creationRules ?? {}),
        cacheKey: `${effectiveSnapshot.fingerprint}:${targetVendorId}:${JSON.stringify(previewBody.creationRules ?? {})}`,
      });
      if (enrichment.fields.length) {
        effectiveSnapshot = {
          ...effectiveSnapshot,
          product: enrichment.product,
          variants: enrichment.variants,
          aiEnrichment: enrichment.fields,
          aiEnrichmentIssues: enrichment.issues,
          aiEnrichmentFetchedAt: new Date().toISOString(),
        } as typeof effectiveSnapshot;
        await updateBackgroundRequestSnapshot({
          id: sourceSnapshotId,
          result: { snapshot: effectiveSnapshot, cached: false },
          executor: 'deepseek-enrichment',
          error: enrichment.issues.length ? 'برخی خروجی‌های AI نیازمند بررسی هستند.' : null,
        });
        // Keep the selected rows' identity and explicit values, but let the
        // shared merge preserve non-empty enrichment fields. The old spread
        // order put the raw selected row last, so an empty `size_guide` from
        // the browser erased the DeepSeek/standard value immediately before
        // the planner and produced TRANSFER_INPUT_REQUIRED on submit.
        variants = mergeDigikalaEnrichedVariants(
          variants,
          sourceSnapshotVariantsToTransferRows(effectiveSnapshot),
        );
      }
      // AI issues are per-field/per-variant diagnostics. Do not reject every
      // variant before deterministic planning; valid source/enriched rows must
      // continue while only unresolved rows remain blocked by the planner.
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: 'DIGIKALA_AI_ENRICHMENT_UNAVAILABLE',
          error: 'فیلدهای ناقص از مبدأ خوانده نشدند و تکمیل خودکار در دسترس نیست.',
          sourceSnapshotId,
          sourceFingerprint,
        },
        { status: 503 },
      );
    }
    const plannerOverrides = new Map(
      variants.map((row) => [
        String(row.product_variant_id ?? row.supplier_code ?? '').trim(),
        row,
      ]),
    );
    const plan = planDigikalaTransfer({
      // Keep planner input and the queued payload on the same canonical rows.
      // The browser may send a selected row with guide values while the
      // persisted snapshot still has the original empty placeholder. Merge
      // those rows before planning so a value visible in preview cannot be
      // lost at the submit boundary.
      sourceSnapshot: {
        ...effectiveSnapshot,
        variants: normalizeDigikalaTransferVariants(
          sourceSnapshotVariantsToTransferRows(effectiveSnapshot).map((sourceRow) => {
            const key = String(
              sourceRow.product_variant_id ?? sourceRow.supplier_code ?? '',
            ).trim();
            return mergeDigikalaTransferVariantOverride(sourceRow, plannerOverrides.get(key));
          }),
        ),
      },
      sourceSnapshotId,
      targetVendorId,
      // This route transfers an already-existing Digikala catalogue product.
      // Package dimensions are required by product creation, not by seller
      // assignment/variant creation for an existing product.
      packageDimensionsRequired: false,
      rules: {
        variantTheme: preflight.variantTheme,
        sizeGuide: preflight.sizeGuide,
        themes: preflight.themes ?? [],
        warrantyOptions: [],
      },
      overrides: {
        packageDimensions,
        variants: Object.fromEntries(
          variants.map((variant) => [
            String(variant.product_variant_id ?? variant.supplier_code ?? '').trim(),
            variant,
          ]),
        ),
      },
    });
    if (plan.state !== 'ready') {
      return NextResponse.json(
        {
          ok: false,
          code: 'TRANSFER_INPUT_REQUIRED',
          error: 'اطلاعات خوانده‌شده از مبدأ برای انتقال کامل نیست.',
          sourceSnapshotId,
          sourceFingerprint,
          issues: plan.issues,
        },
        { status: 422 },
      );
    }
  }
  const operation = await createDigikalaTransferOperation({
    siteBaseUrl,
    sourceVendorId: sourceVendorId || undefined,
    targetVendorId,
    productId,
    variants,
    packageDimensions,
    sourceSnapshotId,
    sourceFingerprint,
    preflight,
    priority: body?.priority === 0 ? 0 : 10,
    requestedBy: String(actor._id),
  });
  const blocked = operation.status === 'needs_input' || operation.status === 'blocked';
  return NextResponse.json(
    {
      ok: !blocked,
      operation,
      ...(blocked
        ? {
            code: 'TRANSFER_INPUT_REQUIRED',
            error: operation.issues?.length
              ? 'اطلاعات اجباری مقصد کامل نیست.'
              : 'عملیات انتقال آماده اجرا نیست.',
          }
        : {}),
    },
    { status: blocked ? 422 : 202 },
  );
}
