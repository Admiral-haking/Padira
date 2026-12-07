import { dgkOpenApiRequest, getDgkFriendlyErrorMessage } from '@/services/digikala/open-api';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';
import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requirePermission } from '@/lib/auth';
import { readbackActive, verifyTransferReadback } from '@/services/digikala/transfer-readback';
import { summarizeDigikalaTransferResult } from '@/services/digikala/transfer-result';
import { isInternalSyncWorkerRequest } from '@/lib/internal-worker-auth';
import {
  marketplaceStockPolicyMessage,
  resolveMarketplaceStockCeiling,
} from '@/services/inventory/marketplace-stock-policy';
import {
  updateDgkActivationById,
  updateDgkVariantStockById,
} from '@/services/digikala/veriant-update';
import { updateDgkPriceById } from '@/services/digikala/price-update';
import { isVerifiedTransferVariant } from '@/services/digikala/transfer-result';
import { resolveUniqueSupplierVariant } from '@/services/digikala/variant-lookup';
import {
  normalizeDigikalaSellerCode,
  pickDigikalaSellerCode,
} from '@/services/digikala/supplier-code';
import { reportStandaloneJobProgress } from '@/services/sync/worker-control-client';
import {
  mergeDigikalaThemeValues,
  buildDigikalaThemeValueIndex,
  normalizeDigikalaCreationRules,
  normalizeDigikalaThemeLabel,
  resolveDigikalaThemeValueId,
  resolveDigikalaSizeGuideValues,
  type DigikalaCreationRules,
  validateDigikalaCreationFields,
  validateDigikalaSizeGuideConfig,
} from '@/services/digikala/creation-contract';
import {
  normalizeDigikalaPackageDimensions,
  validateDigikalaPackageDimensions,
} from '@/services/digikala/transfer-form-validation';

export const runtime = 'nodejs';

/**
 * Cross-panel "become seller": list a product that exists on one Digikala seller
 * account onto another seller account (the target vendor).
 *
 * Three-step:
 *  - step=preview  → GET product-creation/be-seller/{product_id} on the target
 *    vendor (read-only): eligibility, min price, commission, variant form.
 *  - step=prepare   → assign the seller (idempotently) and then read the real
 *    creation rules when Digikala does not expose them before assignment.
 *  - step=submit   → POST product-creation/save on the target vendor (WRITE).
 *
 * The submit step writes to the seller's live Digikala account, so it is only
 * performed when the caller explicitly sets step=submit, and Digikala's full
 * response (including validation errors) is returned so the caller can correct
 * inputs.
 */

function extractDgkMessage(data: unknown, status: number): string {
  const friendly = getDgkFriendlyErrorMessage(status, data);
  if (friendly !== 'خطای نامشخص دیجی‌کالا') return friendly;
  if (typeof data === 'string' && data.trim()) return data.trim();
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>;
    const direct = (record.message as string | undefined) ?? (record.detail as string | undefined);
    if (typeof direct === 'string' && direct.trim()) return direct.trim();
    const errs = record.errors;
    if (Array.isArray(errs) && errs.length) {
      return errs
        .map((e) => (typeof e === 'string' ? e : (e as any)?.message))
        .filter(Boolean)
        .join(' — ');
    }
    if (errs && typeof errs === 'object') {
      return Object.values(errs as Record<string, unknown>)
        .flat()
        .filter(Boolean)
        .join(' — ');
    }
  }
  if (status === 401) return 'احراز هویت دیجی‌کالا منقضی شده — دوباره متصل شوید';
  // Per Digikala's own schema doc (dg8): a 500 is an internal server error on
  // their side. Our request passes their validation (theme_id/theme_value_id,
  // theme count and values are all accepted) yet creation crashes — nothing we
  // send changes it. Point the operator at Digikala support.
  if (status >= 500) {
    return 'خطای داخلی سرور دیجی‌کالا (۵۰۰) — درخواست از اعتبارسنجی عبور می‌کند ولی سمت دیجی‌کالا کرش می‌کند. طبق مستندات باید با Marketplace-API@digikala.com تماس بگیرید.';
  }
  return `درخواست دیجی‌کالا ناموفق بود (خطای ${status})`;
}

type BecomeSellerVariant = {
  product_variant_id?: number | string;
  price?: number;
  stock?: number;
  seller_code?: string;
  supplier_code?: string;
  site_supplier_code?: string;
  color?: string;
  size?: string;
  size_guide?: unknown;
  sizes?: unknown;
  theme_values?: unknown;
  warranty_id?: number | string;
  shipping_type?: string;
  site?: string;
  lead_time?: number | string;
  order_limit?: number;
  /** Source active state — preserved on the target (default true if omitted). */
  active?: boolean | number | string;
  is_active?: boolean | number | string;
  variant_active?: boolean | number | string;
};

async function enrichCreationRuleThemeValues(
  rules: DigikalaCreationRules,
  vendorId: string,
  productId: string,
): Promise<DigikalaCreationRules> {
  const themes = [] as Array<Record<string, unknown>>;
  for (const theme of rules.themes) {
    const themeId = Number(theme.id);
    const themeType = String(theme.type ?? theme.themeType ?? '').toLowerCase();
    if (!Number.isInteger(themeId) || themeId <= 0 || !['colored', 'sized'].includes(themeType)) {
      themes.push(theme);
      continue;
    }
    try {
      const response = pickData(
        await dgkOpenApiRequest({
          vendorId,
          method: 'GET',
          path: ['variants', 'creation', 'themes', String(themeId), 'theme-values'],
          searchParams: new URLSearchParams({ product_id: productId, size: '300' }),
        }),
      );
      const values = Array.isArray(response?.items)
        ? response.items
        : Array.isArray(response)
          ? response
          : [];
      themes.push({ ...theme, values });
    } catch {
      // Missing theme values remain visible as unavailable; the planner will
      // block an ambiguous mapping instead of inventing a destination ID.
      themes.push(theme);
    }
  }
  return { ...rules, themes };
}

function packageDimensionPayload(value: unknown): Record<string, number> {
  const normalized = normalizeDigikalaPackageDimensions(
    value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined,
  );
  return Object.fromEntries(
    Object.entries({
      package_weight: normalized.weight,
      package_width: normalized.width,
      package_length: normalized.length,
      package_height: normalized.height,
    }).filter(([, item]) => typeof item === 'number' && item > 0),
  ) as Record<string, number>;
}

function normalizeActive(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    return !['false', '0', 'inactive', 'disabled', 'off'].includes(value.trim().toLowerCase());
  }
  return true;
}

const verifyVariantReadback = verifyTransferReadback;

function pickData(res: unknown): any {
  const r = res as any;
  return r?.data?.data ?? r?.data ?? r;
}

function variantItems(res: unknown): any[] {
  const queue = [res];
  const seen = new Set<unknown>();
  while (queue.length) {
    const value = queue.shift();
    if (seen.has(value)) continue;
    seen.add(value);
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== 'object') continue;
    const record = value as Record<string, unknown>;
    for (const key of ['data', 'items', 'variants', 'results', 'content']) {
      const child = record[key];
      if (Array.isArray(child)) return child;
      if (child && typeof child === 'object') queue.push(child);
    }
  }
  return [];
}

function responseVariantId(res: unknown): number | undefined {
  const data = pickData(res);
  const candidates = [
    (data as any)?.product_variant_id,
    (data as any)?.variant_id,
    (data as any)?.variantId,
    (data as any)?.variant?.product_variant_id,
    (data as any)?.variant?.id,
    (data as any)?.id,
  ];
  const id = candidates.map(Number).find((value) => Number.isInteger(value) && value > 0);
  return id;
}

function resolveSupplierItem(items: any[], supplierCode: string) {
  return resolveUniqueSupplierVariant<Record<string, any>>(items, supplierCode);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isAlreadyAssignedError(error: any): boolean {
  const status = Number(error?.status);
  const text = JSON.stringify(error?.data ?? error?.message ?? '').toLowerCase();
  return (
    status === 409 ||
    ((status === 400 || status === 422) &&
      /(already|exists|assigned|seller|تکراری|قبلا|قبلاً|ثبت شده|فروشنده)/i.test(text))
  );
}

function isRulesDeferredUntilAssignment(error: any): boolean {
  const status = Number(error?.status);
  if (status !== 400) return false;
  const errors = error?.data?.errors;
  const text = JSON.stringify(errors ?? error?.data ?? error?.message ?? '').toLowerCase();
  return /global_marketplace_seller_product|کالای موردنظر پیدا نشد/.test(text);
}

function isAlreadyCreatedVariantError(error: any): boolean {
  const status = Number(error?.status);
  const text = JSON.stringify(error?.data ?? error?.message ?? '');
  return (
    (status === 400 || status === 409 || status === 422) &&
    /(این تنوع قبلا ساخته شده|این تنوع قبلاً ساخته شده|already.*(created|exists)|variant.*already)/i.test(
      text,
    )
  );
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const internalWorkerRequest = isInternalSyncWorkerRequest(req);
  if (!internalWorkerRequest) await requirePermission(req, 'products:write');
  await connectMongoose();
  const operationId = randomUUID();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const targetVendorId = typeof body?.targetVendorId === 'string' ? body.targetVendorId.trim() : '';
  const productId = String(body?.product_id ?? '').trim();
  const step =
    body?.step === 'submit'
      ? 'submit'
      : body?.step === 'prepare'
        ? 'prepare'
        : body?.step === 'reconcile'
          ? 'reconcile'
          : 'preview';
  const variants: BecomeSellerVariant[] = Array.isArray(body?.variants) ? body.variants : [];
  const packageDimensions =
    body?.packageDimensions && typeof body.packageDimensions === 'object'
      ? (body.packageDimensions as Record<string, unknown>)
      : undefined;
  const syncJobId = internalWorkerRequest
    ? String(req.headers.get('x-sync-job-id') ?? '').trim()
    : '';

  if (!targetVendorId || !productId) {
    return jsonError(400, 'targetVendorId و product_id لازم است');
  }
  if (!/^\d+$/.test(productId)) {
    return jsonError(400, 'product_id نامعتبر است');
  }
  if (step === 'submit' && packageDimensions) {
    const hasAnyDimension = Object.values(packageDimensions).some(
      (value) => String(value ?? '').trim() !== '',
    );
    if (hasAnyDimension) {
      const packageErrors = validateDigikalaPackageDimensions(packageDimensions, true);
      if (packageErrors.length)
        return NextResponse.json(
          {
            error: 'ابعاد بسته‌بندی ناقص یا نامعتبر است.',
            code: 'PACKAGE_DIMENSIONS_INVALID',
            fields: packageErrors,
          },
          { status: 422 },
        );
    }
  }

  try {
    // Step 1 — read-only eligibility / form.
    const beSeller = await dgkOpenApiRequest({
      vendorId: targetVendorId,
      method: 'GET',
      path: ['product-creation', 'be-seller', productId],
    });

    // Eligibility gate: the be-seller response carries commission.canSell —
    // false means this seller account is NOT allowed to list this product
    // (e.g. category/brand restrictions). Surface it clearly instead of
    // blindly assigning and hitting an opaque error later.
    const beSellerData = pickData(beSeller);
    const canSell = beSellerData?.commission?.canSell;
    const referencePriceToman = Math.max(
      0,
      Math.floor(Number(beSellerData?.referencePrice ?? 0) / 10),
    );

    if (step === 'preview') {
      let creationRules: DigikalaCreationRules | undefined;
      let creationRulesWarning: string | undefined;
      let creationRulesDeferred = false;
      try {
        const config = pickData(
          await dgkOpenApiRequest({
            vendorId: targetVendorId,
            method: 'GET',
            path: ['variants', 'creation', productId],
          }),
        );
        creationRules = normalizeDigikalaCreationRules(config);
        // The creation-rules response contains theme identities, while the
        // actual color/size IDs are exposed by the destination theme-values
        // endpoint. Enrich the read-only preview so the planner can resolve a
        // source label without asking the admin to guess an ID.
        creationRules = await enrichCreationRuleThemeValues(
          creationRules,
          targetVendorId,
          productId,
        );
        const sizeGuideFields = creationRules.sizeGuide.fields;
        const configIssues = validateDigikalaSizeGuideConfig(sizeGuideFields);
        if (creationRules.sizeGuide.required && (!sizeGuideFields.length || configIssues.length)) {
          creationRulesWarning =
            configIssues.map((issue) => issue.message).join(' — ') ||
            'راهنمای سایز مقصد اجباری است اما فهرست فیلدهای آن دریافت نشد.';
        }
      } catch (error: any) {
        creationRulesDeferred = isRulesDeferredUntilAssignment(error);
        const status = Number(error?.status);
        const detail = Number.isFinite(status)
          ? extractDgkMessage(error?.data, status)
          : String(error?.message || '').trim();
        creationRulesWarning = [
          creationRulesDeferred
            ? 'مقصد قوانین واریانت را پس از ثبت اولیهٔ کالا ارائه می‌کند'
            : 'راهنمای فیلدهای واریانت از مقصد خوانده نشد',
          Number.isFinite(status) ? `HTTP ${status}` : '',
          creationRulesDeferred ? '' : detail,
        ]
          .filter(Boolean)
          .join(' · ');
      }
      return NextResponse.json({
        step: 'preview',
        // The upstream response can contain a very large product/form payload.
        // The browser only needs the eligibility result and reference price;
        // returning and pretty-printing the raw document can freeze the admin tab.
        beSeller: {
          commission: { canSell: typeof canSell === 'boolean' ? canSell : undefined },
          referencePriceToman,
        },
        canSell,
        creationRules,
        creationRulesDeferred,
        ...(creationRulesWarning ? { creationRulesWarning } : {}),
      });
    }

    if (step === 'prepare') {
      if (canSell === false) {
        return jsonError(403, 'این فروشنده مجاز به فروش این کالا نیست');
      }

      let assign: unknown;
      try {
        assign = await dgkOpenApiRequest({
          vendorId: targetVendorId,
          method: 'POST',
          path: ['product-creation', 'assign'],
          body: { productId: Number(productId) },
        });
      } catch (error: any) {
        if (!isAlreadyAssignedError(error)) throw error;
        assign = { data: { already_assigned: true } };
      }

      // Digikala needs a short propagation window before the creation form is
      // available. This step never creates a variant; it only prepares the
      // seller assignment and returns the destination-owned rules.
      await sleep(2500);
      const config = pickData(
        await dgkOpenApiRequest({
          vendorId: targetVendorId,
          method: 'GET',
          path: ['variants', 'creation', productId],
        }),
      );
      const creationRules = normalizeDigikalaCreationRules(config);
      const configIssues = validateDigikalaSizeGuideConfig(creationRules.sizeGuide.fields);
      const creationRulesWarning =
        creationRules.sizeGuide.required &&
        (!creationRules.sizeGuide.fields.length || configIssues.length)
          ? configIssues.map((issue) => issue.message).join(' — ') ||
            'راهنمای سایز مقصد اجباری است اما فهرست فیلدهای آن دریافت نشد.'
          : undefined;
      return NextResponse.json({
        step: 'prepared',
        prepared: true,
        targetVendorId,
        productId,
        assign: (assign as any)?.data ?? assign,
        creationRules,
        ...(creationRulesWarning ? { creationRulesWarning } : {}),
      });
    }

    if (canSell === false) {
      return jsonError(
        403,
        'این فروشنده مجاز به فروش این کالا نیست (canSell=false) — معمولاً به‌خاطر محدودیت دسته‌بندی یا برند. فروشنده‌ی مقصد دیگری انتخاب کنید.',
      );
    }

    // Step 2 — become a seller of the existing product, then price/stock it.
    if (!variants.length) {
      return jsonError(400, 'حداقل یک واریانت برای ثبت لازم است');
    }

    // Transfer EVERY source variant exactly as-is (active/inactive, in/out of
    // stock) — no dropping. The previous filter silently skipped zero-price,
    // zero-stock variants of no-theme products.
    const mappedVariants = [];
    const missingSupplierCodes: Array<{
      product_variant_id?: number;
      color?: string;
      size?: string;
    }> = [];
    for (const v of variants) {
      // supplier_code is the canonical transfer contract. Keep seller_code as
      // a backwards-compatible input for older callers, but never drop the
      // canonical field before idempotent lookup/read-back.
      const rawSupplierCode = pickDigikalaSellerCode(v);
      const sourceVariantId = Number(v.product_variant_id);
      // Some catalogue responses have no seller SKU. Generate a deterministic
      // one so the destination write remains idempotent and read-back-verifiable.
      const supplierCode = rawSupplierCode;
      if (!supplierCode) {
        missingSupplierCodes.push({
          product_variant_id: Number.isFinite(sourceVariantId) ? sourceVariantId : undefined,
          color: String(v.color ?? '').trim() || undefined,
          size: String(v.size ?? '').trim() || undefined,
        });
        continue;
      }
      const requestedStock = Math.max(0, Math.floor(Number(v.stock) || 0));
      let safeStock = 0;
      if (requestedStock > 0) {
        try {
          const site = await resolveMarketplaceStockCeiling({
            barcode: normalizeDigikalaSellerCode(v.site_supplier_code) || supplierCode,
          });
          safeStock = Math.min(requestedStock, site.ceiling);
        } catch (error) {
          return jsonError(400, marketplaceStockPolicyMessage(error));
        }
      }
      mappedVariants.push({
        product_variant_id: Number(v.product_variant_id) || undefined,
        // The source seller price is authoritative for a copy. Never replace
        // a missing source value with the destination reference price.
        price: Math.max(0, Math.floor(Number(v.price) || 0)),
        stock: safeStock,
        supplier_code: supplierCode,
        color: String(v.color ?? '').trim(),
        size: String(v.size ?? '').trim(),
        size_guide: v.size_guide,
        sizes: v.sizes,
        theme_values: v.theme_values,
        order_limit: Math.max(1, Math.floor(Number(v.order_limit) || 5)),
        warranty_id: v.warranty_id,
        shipping_type: v.shipping_type,
        site: v.site,
        lead_time: v.lead_time,
        active: normalizeActive(v.active ?? v.is_active ?? v.variant_active),
        is_active: normalizeActive(v.is_active ?? v.active ?? v.variant_active),
      });
    }

    if (missingSupplierCodes.length) {
      return NextResponse.json(
        {
          error: 'کد فروشنده دیجی‌کالا برای بعضی واریانت‌ها وجود ندارد؛ کد محلی جایگزین نشد.',
          code: 'MISSING_DIGIKALA_SUPPLIER_CODE',
          variantResults: missingSupplierCodes.map((variant) => ({
            ...variant,
            created: 'validation_failed',
            error: 'supplier_code_missing',
            verified: false,
          })),
        },
        { status: 422 },
      );
    }
    if (!mappedVariants.length) {
      return jsonError(400, 'هیچ واریانتی برای ثبت یافت نشد');
    }

    // Reconciliation is deliberately read-only. Once a creation request may
    // have reached Digikala, this path is the only safe follow-up: locate the
    // destination listing by supplier_code and compare the requested state.
    if (step === 'reconcile') {
      const variantResults = [];
      for (const variant of mappedVariants) {
        const response = pickData(
          await dgkOpenApiRequest({
            vendorId: targetVendorId,
            method: 'GET',
            path: ['variants'],
            searchParams: new URLSearchParams({
              'search[search_term]': variant.supplier_code,
              page: '1',
              size: '20',
            }),
          }),
        );
        const resolved = resolveSupplierItem(variantItems(response), variant.supplier_code);
        if (resolved.ambiguous) {
          variantResults.push({
            ...variant,
            created: 'ambiguous_readback',
            error: 'کد فروشنده در مقصد چند رکورد دارد؛ بررسی دستی لازم است.',
            readback: { verified: false, pending: true },
          });
          continue;
        }
        if (!resolved.match) {
          variantResults.push({
            ...variant,
            created: 'readback_missing',
            error: 'واریانت با این کد فروشنده در مقصد پیدا نشد.',
            readback: { verified: false, pending: true },
          });
          continue;
        }
        const readback = verifyVariantReadback(resolved.match, {
          stock: variant.stock,
          priceRial: variant.price * 10,
          active: variant.active,
        });
        variantResults.push({
          ...variant,
          product_variant_id:
            resolved.match.product_variant_id ?? resolved.match.variant_id ?? resolved.match.id,
          created: readback.verified ? 'already_exists' : 'readback_mismatch',
          readback,
          ...(readback.verified
            ? {}
            : { error: 'واریانت مقصد پیدا شد اما قیمت، موجودی یا وضعیت فعال برابر نیست.' }),
        });
      }
      const summary = summarizeDigikalaTransferResult({ variantResults }, mappedVariants.length);
      return NextResponse.json({
        operationId,
        step: 'reconciled',
        targetVendorId,
        productId,
        variantResults,
        businessStatus: summary.status,
        failureCategory: summary.result.failureCategory,
        verified: summary.verified,
      });
    }

    // 2a — register the seller on the product FIRST (POST assign { productId }).
    // Variants can only be created after this seller-registration is in place.
    let assign: any;
    try {
      assign = await dgkOpenApiRequest({
        vendorId: targetVendorId,
        method: 'POST',
        path: ['product-creation', 'assign'],
        body: { productId: Number(productId) },
      });
    } catch (error: any) {
      // Re-running a transfer for a product already assigned to this seller is
      // idempotent. Do not turn that state into a product-level failure; the
      // per-variant duplicate/read-back checks below remain authoritative.
      if (!isAlreadyAssignedError(error)) throw error;
      assign = { data: { already_assigned: true } };
    }

    // Give Digikala a moment to propagate the assignment before adding
    // variants — creating a variant against a not-yet-propagated assignment
    // is one suspected cause of the opaque 500s.
    await sleep(2500);

    // 2b — read the variant-creation config: default warranty + theme ids.
    let warrantyId: unknown;
    let variantTheme = 'no_color_no_size';
    let sizeThemeId: number | undefined;
    let colorThemeId: number | undefined;
    let themesCount = 0;
    let themes: Array<{
      id: number;
      themeType: string;
      required?: boolean;
      is_required?: boolean;
    }> = [];
    let leadTime = 1;
    let sizeGuideConfig: any[] = [];
    let sizeGuideRequired = false;
    let resolvedCreationRules: DigikalaCreationRules | undefined;
    try {
      const cfg = pickData(
        await dgkOpenApiRequest({
          vendorId: targetVendorId,
          method: 'GET',
          path: ['variants', 'creation', productId],
        }),
      );
      // Prefer the universal "اصالت و سلامت فیزیکی کالا" warranty (valid for
      // virtually every product, and what source listings use) over a random
      // brand-specific warranty that warranty_options[0] may point to.
      const warrantyOptions = (cfg?.warranty_options ?? []) as Array<{
        id: unknown;
        title?: string;
      }>;
      const genericWarranty = warrantyOptions.find((w) => String(w?.title ?? '').includes('اصالت'));
      warrantyId = genericWarranty?.id ?? warrantyOptions[0]?.id;
      variantTheme = String(cfg?.variant_theme ?? 'no_color_no_size');
      // lead_time is documented as optional, but Digikala's create handler
      // actually 500-crashes without it. Use the category's allowed max
      // (a known-valid value, matching how source listings are created).
      const leadTimeMax = Number(cfg?.lead_time_max);
      if (Number.isFinite(leadTimeMax) && leadTimeMax > 0) leadTime = leadTimeMax;
      themes = (cfg?.themes ?? []) as Array<{
        id: number;
        themeType: string;
        required?: boolean;
        is_required?: boolean;
      }>;
      themesCount = themes.length;
      const normalizedRules = normalizeDigikalaCreationRules(cfg);
      sizeGuideConfig = normalizedRules.sizeGuide.fields;
      sizeGuideRequired = normalizedRules.sizeGuide.required;
      resolvedCreationRules = normalizedRules;
      for (const t of themes) {
        if (t.themeType === 'sized') sizeThemeId = t.id;
        if (t.themeType === 'colored') colorThemeId = t.id;
      }
    } catch (e: any) {
      return NextResponse.json(
        {
          error: extractDgkMessage(e?.data, e?.status ?? 500),
          stage: 'creation-config',
          status: e?.status,
          data: e?.data,
          assign: assign.data,
        },
        { status: e?.status ?? 500 },
      );
    }

    // 2c — build name→id maps for the size/color themes from theme-values.
    async function themeValueMap(themeId: number) {
      const readThemeValues = async (withProduct: boolean) => {
        const res = pickData(
          await dgkOpenApiRequest({
            vendorId: targetVendorId,
            method: 'GET',
            path: ['variants', 'creation', 'themes', String(themeId), 'theme-values'],
            searchParams: new URLSearchParams({
              ...(withProduct ? { product_id: productId } : {}),
              size: '300',
            }),
          }),
        );
        return (res?.items ?? (Array.isArray(res) ? res : [])) as any[];
      };
      const items = await readThemeValues(true);
      // Some categories return an empty product-scoped list even though the
      // same valid theme values are available globally on the seller panel.
      const allItems = items.length ? items : await readThemeValues(false);
      return buildDigikalaThemeValueIndex(allItems);
    }
    let sizeMap = sizeThemeId ? await themeValueMap(sizeThemeId) : null;
    const requestedSizes = new Set<string>();
    const colorMap = colorThemeId ? await themeValueMap(colorThemeId) : null;
    const resolveThemeValue = (
      map: ReturnType<typeof buildDigikalaThemeValueIndex> | null,
      value: unknown,
    ) => {
      if (!map || value == null || String(value).trim() === '') return undefined;
      const resolved = resolveDigikalaThemeValueId(map, normalizeDigikalaThemeLabel(value));
      return resolved.ambiguous ? undefined : resolved.id;
    };
    const sourceThemeValueId = (value: unknown, themeType: string): number | undefined => {
      const values = Array.isArray(value) ? value : [];
      for (const item of values) {
        const type = String(item?.themeType ?? item?.theme_type ?? '').toLowerCase();
        if (type && !type.includes(themeType)) continue;
        const candidate = item?.themeValue ?? item?.theme_value ?? item;
        const id = Number(
          candidate?.id ?? candidate?.theme_value_id ?? item?.themeValueId ?? item?.theme_value_id,
        );
        const labels = [
          candidate?.titleFa,
          candidate?.title_fa,
          candidate?.title,
          candidate?.titleEn,
          candidate?.title_en,
          item?.label,
          item?.label_en,
          item?.themeLabel,
        ];
        if (
          Number.isFinite(id) &&
          labels.some(
            (label) => normalizeDigikalaThemeLabel(label) === normalizeDigikalaThemeLabel(value),
          )
        ) {
          return id;
        }
      }
      return undefined;
    };
    async function requestMissingSize(themeId: number, title: string) {
      let lastError: unknown;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        try {
          await dgkOpenApiRequest({
            vendorId: targetVendorId,
            method: 'POST',
            path: ['variants', 'creation', 'size', 'request'],
            body: { product_id: Number(productId), title, theme_id: themeId },
          });
          await sleep(800 * attempt);
          sizeMap = await themeValueMap(themeId);
          const resolved = resolveThemeValue(sizeMap, title);
          if (resolved != null) return resolved;
        } catch (error) {
          lastError = error;
        }
        if (attempt < 3) await sleep(1200);
      }
      if (lastError) throw lastError;
      return undefined;
    }

    // 2d — create the seller's variant for each row (sets price/stock/size/color).
    //
    // NOTE on themes (per Digikala's validation messages + docs):
    //   - Single-theme category  → pass size_id (sized) or color_id (colored).
    //   - Multi-theme category   → must NOT pass size_id/color_id; pass the
    //     theme_values array instead: [{ theme_id, theme_value_id }, ...].
    // We detect multi-theme by the number of themes on the creation config.
    const isMultiTheme = themesCount > 1;
    const variantResults: Array<Record<string, unknown>> = [];

    const reportProgress = async () => {
      if (!syncJobId) return;
      const completed = variantResults.length;
      const succeeded = variantResults.filter((variant) =>
        isVerifiedTransferVariant(variant),
      ).length;
      const failed = variantResults.filter((variant) => {
        if (isVerifiedTransferVariant(variant)) return false;
        if (
          variant.readback &&
          typeof variant.readback === 'object' &&
          (variant.readback as { pending?: unknown }).pending === true
        )
          return false;
        return !['readback_pending', 'readback_missing', 'accepted_unverified'].includes(
          String(variant.created ?? ''),
        );
      }).length;
      await reportStandaloneJobProgress({
        jobId: syncJobId,
        total: mappedVariants.length,
        completed,
        succeeded,
        failed,
      });
    };
    await reportProgress();

    // Read the destination product variants once before the per-variant loop.
    // The old path issued one search request for every supplier code before
    // creation, which made a 14-variant transfer need dozens of serialized
    // requests. Keep the per-code lookup as a fallback because some seller
    // accounts do not index product ids in their variants search.
    let prefetchedExistingItems: any[] | null = null;
    try {
      const prefetched = pickData(
        await dgkOpenApiRequest({
          vendorId: targetVendorId,
          method: 'GET',
          path: ['variants'],
          searchParams: new URLSearchParams({
            'search[search_term]': productId,
            page: '1',
            size: '50',
          }),
        }),
      );
      const items = variantItems(prefetched);
      if (items.length) prefetchedExistingItems = items;
    } catch {
      // The authoritative per-supplier lookup below remains the fallback.
    }
    const findExistingItems = async (supplierCode: string): Promise<any[]> => {
      if (prefetchedExistingItems) {
        const cached = resolveSupplierItem(prefetchedExistingItems, supplierCode);
        if (cached.match || cached.ambiguous) return prefetchedExistingItems;
      }
      return variantItems(
        pickData(
          await dgkOpenApiRequest({
            vendorId: targetVendorId,
            method: 'GET',
            path: ['variants'],
            searchParams: new URLSearchParams({
              'search[search_term]': supplierCode,
              page: '1',
              size: '20',
            }),
          }),
        ),
      );
    };

    // Digikala throttles variant creation hard (rate_limit.max ≈ 6 per window).
    // Firing 30 back-to-back yields a wall of 429s, so we pace requests and,
    // on 429, back off and retry instead of giving up on the row.
    let createdCount = 0;
    for (const v of mappedVariants) {
      let sizeId = sizeThemeId ? resolveThemeValue(sizeMap, v.size) : undefined;
      const colorId = colorThemeId ? resolveThemeValue(colorMap, v.color) : undefined;
      const sourceThemeValues = v.theme_values;
      if (sizeId == null && sizeThemeId) sizeId = sourceThemeValueId(sourceThemeValues, 'sized');
      const sourceColorId =
        colorId == null ? sourceThemeValueId(sourceThemeValues, 'color') : colorId;
      const sizeKey = normalizeDigikalaThemeLabel(v.size);
      if (sizeThemeId && v.size && sizeId == null && !requestedSizes.has(sizeKey)) {
        requestedSizes.add(sizeKey);
        try {
          sizeId = await requestMissingSize(sizeThemeId, v.size);
        } catch {
          // The actual result below keeps the exact missing-size reason visible.
        }
      }
      const mergedThemeValues = mergeDigikalaThemeValues(sourceThemeValues, [
        sizeThemeId && sizeId ? { theme_id: sizeThemeId, theme_value_id: sizeId } : undefined,
        colorThemeId && sourceColorId
          ? { theme_id: colorThemeId, theme_value_id: sourceColorId }
          : undefined,
      ]);
      let sizeGuideValues: Array<{ id: string; value: number }> = [];
      const createBody: Record<string, unknown> = {
        // Preserve the source variant's active/inactive state as-is.
        is_active: v.is_active ?? v.active,
        order_limit: v.order_limit,
        marketplace_seller_stock: v.stock,
        price: v.price * 10, // UI Toman -> Rial
        warranty_id: v.warranty_id ?? warrantyId,
        site: v.site || 'digikala',
        shipping_type: v.shipping_type || 'digikala',
        lead_time:
          Number.isInteger(Number(v.lead_time)) && Number(v.lead_time) > 0
            ? Math.min(Number(v.lead_time), leadTime)
            : leadTime, // required in practice — omitting it 500-crashes DGK
        ...(v.supplier_code ? { supplier_code: v.supplier_code } : {}),
        ...packageDimensionPayload(body?.packageDimensions),
      };

      if (sizeGuideRequired && sizeGuideConfig.length) {
        sizeGuideValues = resolveDigikalaSizeGuideValues(
          sizeGuideConfig,
          v.size_guide ?? v.sizes ?? v.theme_values,
        );
        if (sizeGuideValues.length) createBody.sizes = sizeGuideValues;
      }

      if (isMultiTheme) {
        // Multi-theme → theme_values array; size_id/color_id are rejected.
        if (mergedThemeValues.length) createBody.theme_values = mergedThemeValues;
      } else {
        // Single-theme → size_id / color_id directly.
        if (sourceColorId) createBody.color_id = sourceColorId;
        if (sizeId) createBody.size_id = sizeId;
      }
      const result: Record<string, unknown> = {
        operationId,
        targetVendorId,
        productId,
        size: v.size,
        color: v.color,
      };
      result.product_variant_id = v.product_variant_id;
      result.supplier_code = v.supplier_code;
      result.requestDiagnostics = {
        fields: Object.entries(createBody)
          .filter(([, value]) => value !== undefined)
          .map(([field]) => field)
          .sort(),
        variantTheme,
        themeValueCount: mergedThemeValues.length,
        sizeGuideFieldCount: sizeGuideValues.length,
        hasWarranty: warrantyId !== undefined && warrantyId !== null,
      };
      if (sizeThemeId && v.size && sizeId == null)
        result.warning = `سایز «${v.size}» در مقصد پیدا نشد`;
      if (colorThemeId && v.color && colorId == null)
        result.warning = `${result.warning ? result.warning + ' — ' : ''}رنگ «${v.color}» پیدا نشد`;

      const fieldIssues = validateDigikalaCreationFields({
        variantTheme,
        size: v.size,
        color: v.color,
        sizeThemeId,
        colorThemeId,
        sizeId,
        colorId: sourceColorId,
        themes,
        themeValues: mergedThemeValues,
        sizeGuideRequired,
        sizeGuideConfig,
        sizeGuideValues,
      });
      if (fieldIssues.length) {
        result.created = 'validation_failed';
        result.error = fieldIssues.map((issue) => issue.message).join(' — ');
        result.errors = fieldIssues;
        result.sent = createBody;
        result.attempts = 0;
        variantResults.push(result);
        await reportProgress();
        continue;
      }

      // Retry on 429 (rate limit). With lead_time now sent, the previous
      // blanket 500s are gone; a stray 500 is retried once as well.
      let lastErr: any;
      let transferAttempts = 0;
      // Once creation is accepted, a read-back failure must never replay the
      // POST. Replaying it can create duplicates or mutate a different target
      // while the original request is still settling upstream.
      let creationAccepted = false;
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        transferAttempts = attempt;
        try {
          if (v.supplier_code) {
            const existingItems = await findExistingItems(v.supplier_code);
            const duplicateResult = resolveSupplierItem(existingItems, v.supplier_code);
            if (duplicateResult.ambiguous) {
              result.created = 'ambiguous_readback';
              result.error =
                'کد فروشنده در مقصد چند رکورد دارد؛ انتقال برای جلوگیری از تغییر رکورد اشتباه متوقف شد';
              lastErr = undefined;
              break;
            }
            const duplicate = duplicateResult.match;
            if (duplicate) {
              let duplicateForReadback = duplicate;
              const duplicateId = Number(duplicate.product_variant_id ?? duplicate.id);
              if (Number.isInteger(duplicateId) && duplicateId > 0) {
                const readback = verifyVariantReadback(duplicate, {
                  stock: v.stock,
                  priceRial: v.price * 10,
                  active: v.active,
                });
                if (!readback.verified) {
                  if (readback.observedStock !== readback.expectedStock)
                    await updateDgkVariantStockById(targetVendorId, duplicateId, v.stock);
                  if (readback.observedPrice !== readback.expectedPrice)
                    await updateDgkPriceById(targetVendorId, duplicateId, v.price);
                  const refreshed = pickData(
                    await dgkOpenApiRequest({
                      vendorId: targetVendorId,
                      method: 'GET',
                      path: ['variants'],
                      searchParams: new URLSearchParams({
                        'search[search_term]': v.supplier_code,
                        page: '1',
                        size: '20',
                      }),
                    }),
                  );
                  const refreshedResult = resolveUniqueSupplierVariant(
                    variantItems(refreshed),
                    v.supplier_code,
                  );
                  if (refreshedResult.match) duplicateForReadback = refreshedResult.match;
                }
              }
              const duplicateActive = readbackActive(
                duplicateForReadback.active ?? duplicateForReadback.is_active,
              );
              if (duplicateActive !== undefined && duplicateActive !== v.active) {
                await updateDgkActivationById(
                  targetVendorId,
                  Number(duplicate.product_variant_id ?? duplicate.id),
                  v.active,
                );
                // Re-evaluate the same object after the activation write. The
                // stock and price checks must remain authoritative, while the
                // corrected active state must no longer leave a false mismatch.
                duplicateForReadback.active = v.active;
              }
              result.created = 'already_exists';
              result.error = 'این واریانت قبلاً در پنل مقصد وجود دارد؛ ارسال تکراری انجام نشد';
              result.readback = {
                product_variant_id: duplicate.product_variant_id,
                ...verifyVariantReadback(duplicate, {
                  stock: v.stock,
                  priceRial: v.price * 10,
                  active: v.active,
                }),
              };
              if (!(result.readback as any).verified) {
                result.created = 'readback_mismatch';
                result.error =
                  'واریانت مقصد وجود دارد اما قیمت، موجودی یا وضعیت فعال‌بودن با درخواست برابر نیست';
              }
              if (isVerifiedTransferVariant(result)) createdCount += 1;
              lastErr = undefined;
              break;
            }
          }
          const creationResponse = await dgkOpenApiRequest({
            vendorId: targetVendorId,
            method: 'POST',
            path: ['variants', 'creation', productId],
            body: createBody,
          });
          creationAccepted = true;
          // A 2xx from creation only means the request was accepted. Read the
          // destination catalogue back before reporting success to the admin.
          if (v.supplier_code) {
            let found: any;
            const createdVariantId = responseVariantId(creationResponse.data);
            if (createdVariantId) {
              try {
                const direct = await dgkOpenApiRequest({
                  vendorId: targetVendorId,
                  method: 'GET',
                  path: ['variants', String(createdVariantId)],
                });
                const directItems = variantItems(direct);
                found = directItems[0] ?? pickData(direct);
              } catch {
                // Some DGK accounts do not expose GET /variants/{id}; use the
                // seller-code search below as the portable fallback.
              }
            }
            for (let readAttempt = 1; readAttempt <= 2 && !found; readAttempt += 1) {
              const readback = pickData(
                await dgkOpenApiRequest({
                  vendorId: targetVendorId,
                  method: 'GET',
                  path: ['variants'],
                  searchParams: new URLSearchParams({
                    'search[search_term]': v.supplier_code,
                    page: '1',
                    size: '20',
                  }),
                }),
              );
              const items = variantItems(readback);
              const foundResult = resolveSupplierItem(items, v.supplier_code);
              if (foundResult.ambiguous) {
                result.readback = { verified: false, ambiguous: true };
                result.created = 'ambiguous_readback';
                result.error = 'read-back مقصد برای کد فروشنده چند رکورد داشت';
                break;
              }
              found = foundResult.match;
              if (!found && readAttempt < 2) await sleep(2500);
            }
            if (result.created === 'ambiguous_readback') {
              lastErr = undefined;
              break;
            }
            result.readback = found
              ? {
                  product_variant_id: found.product_variant_id,
                  ...verifyVariantReadback(found, {
                    stock: v.stock,
                    priceRial: v.price * 10,
                    active: v.active,
                  }),
                }
              : {
                  verified: false,
                  expectedStock: v.stock,
                  expectedPrice: v.price * 10,
                  expectedActive: v.active,
                };
            if (!found) {
              result.created = 'readback_missing';
              result.error = 'درخواست پذیرفته شد اما واریانت در خواندن مجدد مقصد پیدا نشد';
            } else if (
              !(result.readback as any).verified &&
              readbackActive(found.active ?? found.is_active) !== undefined &&
              readbackActive(found.active ?? found.is_active) !== v.active
            ) {
              await updateDgkActivationById(
                targetVendorId,
                Number(found.product_variant_id),
                v.active,
              );
              const correctedReadback = verifyVariantReadback(
                { ...found, active: v.active },
                { stock: v.stock, priceRial: v.price * 10, active: v.active },
              );
              result.readback = {
                product_variant_id: found.product_variant_id,
                ...correctedReadback,
              };
              result.created = correctedReadback.verified ? 'ok' : 'readback_mismatch';
              if (!correctedReadback.verified)
                result.error = 'وضعیت فعال اصلاح شد اما قیمت یا موجودی با درخواست برابر نیست';
            } else if (!(result.readback as any).verified) {
              result.created = 'readback_mismatch';
              result.error = 'واریانت مقصد پیدا شد اما قیمت یا موجودی با درخواست برابر نیست';
            } else {
              result.created = 'ok';
            }
          } else {
            result.created = 'accepted_without_readback';
            result.error = 'کد فروشنده ندارد؛ ثبت مقصد قابل تأیید مجدد نیست';
          }
          if (result.created === 'ok') createdCount += 1;
          lastErr = undefined;
          break;
        } catch (e: any) {
          lastErr = e;
          if (creationAccepted) {
            result.created = 'readback_pending';
            result.error =
              'ثبت دیجی‌کالا پذیرفته شد اما خواندن مجدد مقصد به‌دلیل timeout قطعی نشد؛ ثبت دوباره انجام نشد';
            result.readback = {
              verified: false,
              pending: true,
              expectedStock: v.stock,
              expectedPrice: v.price * 10,
              expectedActive: v.active,
            };
            lastErr = undefined;
            break;
          }
          const status = e?.status ?? 500;
          if (isAlreadyCreatedVariantError(e) && v.supplier_code) {
            // A duplicate response means the write was already accepted, but
            // Digikala's seller-code search can lag behind the write. Poll the
            // read-back endpoint instead of declaring a hard missing result or
            // replaying the POST (which could create/mutate another target).
            let duplicate: any;
            let duplicateAmbiguous = false;
            for (let readAttempt = 1; readAttempt <= 2 && !duplicate; readAttempt += 1) {
              const existing = pickData(
                await dgkOpenApiRequest({
                  vendorId: targetVendorId,
                  method: 'GET',
                  path: ['variants'],
                  searchParams: new URLSearchParams({
                    'search[search_term]': v.supplier_code,
                    page: '1',
                    size: '20',
                  }),
                }),
              );
              const duplicateResult = resolveSupplierItem(variantItems(existing), v.supplier_code);
              if (duplicateResult.ambiguous) {
                duplicateAmbiguous = true;
                break;
              }
              duplicate = duplicateResult.match;
              if (!duplicate && readAttempt < 2) await sleep(2500);
            }
            const duplicateResult = { match: duplicate, ambiguous: duplicateAmbiguous };
            if (duplicateResult.ambiguous) {
              result.created = 'ambiguous_readback';
              result.error = 'پاسخ تکراری بود اما مقصد برای کد فروشنده چند رکورد دارد';
              lastErr = undefined;
              break;
            }
            result.created = duplicate ? 'already_exists' : 'readback_pending';
            result.error = duplicate
              ? 'این واریانت قبلاً ساخته شده بود؛ ثبت به‌صورت idempotent تأیید شد'
              : 'دیجی‌کالا پاسخ تکراری داد؛ read-back هنوز propagation نشده و نیازمند تطبیق مجدد است';
            result.readback = duplicate
              ? {
                  product_variant_id: duplicate.product_variant_id,
                  ...verifyVariantReadback(duplicate, {
                    stock: v.stock,
                    priceRial: v.price * 10,
                    active: v.active,
                  }),
                }
              : {
                  verified: false,
                  pending: true,
                  expectedStock: v.stock,
                  expectedPrice: v.price * 10,
                  expectedActive: v.active,
                };
            if (duplicate && !(result.readback as any).verified) {
              result.created = 'readback_mismatch';
              result.error =
                'واریانت قبلی وجود دارد اما read-back قیمت، موجودی یا وضعیت آن را تأیید نکرد';
            }
            lastErr = undefined;
            break;
          }
          if (status === 429 && attempt < 3) {
            await sleep(10_000); // wait out the rate window, then retry
            continue;
          }
          if (status >= 500 && attempt < 2) {
            await sleep(2_000);
            continue;
          }
          break;
        }
      }
      if (lastErr) {
        const status = lastErr?.status ?? 500;
        result.created = extractDgkMessage(lastErr?.data, status);
        result.errors = (lastErr?.data as any)?.errors;
        result.status = status;
        result.raw = lastErr?.data; // surface DGK's raw body (e.g. opaque 500s)
        result.sent = createBody;
      }
      result.attempts = transferAttempts;
      variantResults.push(result);
      await reportProgress();
      // Pace well under the per-window cap to avoid tripping 429 at all.
      await sleep(1500);
    }

    const transferSummary = summarizeDigikalaTransferResult(
      { variantResults },
      mappedVariants.length,
    );
    logErrorLater({
      level: transferSummary.status === 'succeeded' ? 'info' : 'error',
      category: 'marketplace',
      source: 'digikala.become-seller',
      message: `become_seller_result:${transferSummary.status}`,
      metadata: {
        targetVendorId,
        productId,
        variantTheme,
        variantCount: mappedVariants.length,
        verified: transferSummary.verified,
        failureCategory: transferSummary.result.failureCategory,
      },
    });
    logAuditLater({
      action: 'create',
      entity: 'digikalaBecomeSeller',
      entityId: productId,
      entityLabel: productId,
      summary: 'ثبت کالا به عنوان فروشنده در دیجی‌کالا',
      actor: {
        id: req.headers.get('x-user-id') ?? undefined,
        phone: req.headers.get('x-user-phone') ?? undefined,
        roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
      },
      severity: 'high',
      metadata: {
        targetVendorId,
        productId,
        variantTheme,
        created: createdCount,
        total: mappedVariants.length,
      },
      ...requestContext(req),
    });

    const responseStatus =
      transferSummary.status === 'succeeded'
        ? 200
        : transferSummary.status === 'partial'
          ? 207
          : transferSummary.status === 'pending'
            ? 202
            : 422;
    return NextResponse.json(
      {
        operationId,
        step: 'submitted',
        assign: assign.data,
        variantTheme,
        created: createdCount,
        total: mappedVariants.length,
        variantResults,
        ...(resolvedCreationRules ? { creationRules: resolvedCreationRules } : {}),
        businessStatus: transferSummary.status,
        failureCategory: transferSummary.result.failureCategory,
        verified: transferSummary.verified,
      },
      { status: responseStatus },
    );
  } catch (error: any) {
    const status = error?.status ?? 500;
    logErrorLater({
      category: 'marketplace',
      source: 'digikala.become-seller',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { targetVendorId, productId, step, status, data: error?.data },
    });
    return NextResponse.json(
      {
        error: extractDgkMessage(error?.data ?? error?.message, status),
        status,
        action:
          status === 401 || status === 403
            ? 'reauthorize_target_vendor_scopes'
            : status === 429
              ? 'retry_after_rate_limit'
              : status >= 500
                ? 'read_back_before_retry'
                : 'correct_variant_data',
        data: error?.data,
      },
      { status },
    );
  }
}
