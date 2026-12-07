import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { bslApiRoutes } from '@/basalaam/constants/route';
import { bslBearerHeader } from '@/services/basalaam/auth';
import { Get, POST as postJson } from '@/services/http/client';
import { persistBasalaamProductCreationLinkage } from '@/services/marketplace/product-creation/linkage';
import {
  buildBasalamVariantExpectations,
  buildBasalamVariantResults,
} from '@/services/basalaam/product-creation-adapter';
import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';

function responseJson(requestId: string, payload: Record<string, unknown>, init?: ResponseInit) {
  return NextResponse.json(
    {
      requestId,
      providerStatus: 'validation',
      businessStatus: 'failed',
      failureCategory: 'validation',
      attempts: 1,
      readbackChecks: null,
      ...payload,
    },
    init,
  );
}

function unwrap(value: any): any {
  return value?.data?.data ?? value?.data ?? value;
}
function message(error: any) {
  const value = error?.data ?? error?.message ?? error;
  if (typeof value === 'string') return value;
  return String(value?.message ?? value?.error ?? value?.detail ?? 'خطای نامشخص باسلام');
}

function collectAttributes(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return [];
  const direct = [value.attributes, value.items, value.data, value.category_attributes].find(
    Array.isArray,
  );
  if (direct) return direct;
  return Object.values(value).flatMap((item) => collectAttributes(item));
}

export async function POST(req: NextRequest) {
  const requestId = req.headers.get('x-request-id')?.trim().slice(0, 128) || randomUUID();
  await requirePermission(req, 'products:write');
  let body: any;
  try {
    body = await req.json();
  } catch {
    return responseJson(requestId, { error: 'JSON نامعتبر است' }, { status: 400 });
  }
  const authVendor = String(body?.vendorId ?? '').trim();
  const categoryId = Number(body?.categoryId);
  const step = body?.step === 'submit' ? 'submit' : 'preview';
  if (!authVendor || !Number.isFinite(categoryId) || categoryId <= 0)
    return responseJson(requestId, { error: 'vendorId و categoryId الزامی است' }, { status: 400 });
  try {
    const { headers, vendor_id } = await bslBearerHeader(authVendor);
    const attributes = unwrap(
      await Get<any>(bslApiRoutes.category_attributes(categoryId), headers),
    );
    const required = collectAttributes(attributes).filter(
      (a: any) => a?.required === true || a?.is_required === true,
    );
    const provided = Array.isArray(body?.attributes) ? body.attributes : [];
    const missing = required
      .filter(
        (a: any) =>
          !provided.some(
            (x: any) => String(x?.id) === String(a.id) && x?.value !== undefined && x?.value !== '',
          ),
      )
      .map((a: any) => a.title ?? a.id);
    if (missing.length)
      return NextResponse.json(
        { stage: 'attributes', error: 'ویژگی‌های اجباری باسلام کامل نشده‌اند', missing },
        { status: 422 },
      );
    const payload = {
      name: String(body.name ?? '').trim(),
      description: String(body.description ?? '').trim(),
      category_id: categoryId,
      primary_price: Number(body.primaryPrice),
      price: Number(body.price ?? body.primaryPrice),
      stock: Math.max(0, Math.floor(Number(body.stock) || 0)),
      weight: Number(body.weight) || undefined,
      package_weight: Number(body.packageWeight) || undefined,
      unit_quantity: Number(body.unitQuantity) || 1,
      unit_type: body.unitType ?? 'numeric',
      status: body.status ?? 2976,
      attributes: provided,
      variations: Array.isArray(body.variations)
        ? body.variations
        : Array.isArray(body.variants)
          ? body.variants
          : undefined,
    };
    if (!payload.name || !Number.isFinite(payload.primary_price) || payload.primary_price <= 0)
      return NextResponse.json(
        { stage: 'validation', error: 'نام و قیمت معتبر باسلام لازم است' },
        { status: 422 },
      );
    if (step === 'preview')
      return responseJson(requestId, {
        step,
        valid: true,
        vendorId: vendor_id,
        categoryId,
        requiredAttributes: required,
        payload,
        providerStatus: 'validated',
        businessStatus: 'accepted',
        failureCategory: undefined,
        attempts: 0,
      });
    const created = unwrap(await postJson(bslApiRoutes.new_product(vendor_id), payload, headers));
    const productId = Number(created?.id ?? created?.product_id ?? created?.product?.id);
    if (!Number.isFinite(productId) || productId <= 0)
      return NextResponse.json(
        { stage: 'create', error: 'شناسه محصول از باسلام دریافت نشد', response: created },
        { status: 502 },
      );
    const readback = unwrap(await Get<any>(bslApiRoutes.product(productId), headers));
    const readbackId = Number(readback?.id ?? readback?.product_id ?? readback?.product?.id);
    const readbackProduct = readback?.product ?? readback;
    const readbackChecks = {
      id: readbackId === productId,
      price:
        readbackProduct?.price == null && readbackProduct?.primary_price == null
          ? null
          : Number(readbackProduct?.price ?? readbackProduct?.primary_price) === payload.price,
      stock:
        readbackProduct?.stock == null && readbackProduct?.inventory == null
          ? null
          : Number(readbackProduct?.stock ?? readbackProduct?.inventory) === payload.stock,
    };
    const requestedVariants = Array.isArray(payload.variations) ? payload.variations : [];
    const expectedVariants = buildBasalamVariantExpectations(requestedVariants);
    const variantResults = buildBasalamVariantResults(expectedVariants, readbackProduct);
    const variantsVerified =
      expectedVariants.length === 0 && variantResults.length === 0
        ? true
        : variantResults.length === expectedVariants.length &&
          variantResults.every((variant) => variant.readbackVerified);
    const readbackVerified =
      readbackChecks.id &&
      readbackChecks.price !== false &&
      readbackChecks.stock !== false &&
      variantsVerified;
    let linkage: unknown;
    if (body?.sourceProductId) {
      try {
        linkage = await persistBasalaamProductCreationLinkage({
          sourceProductId: String(body.sourceProductId),
          vendorId: String(vendor_id),
          remoteProductId: productId,
          readback: readbackProduct,
        });
      } catch (error: any) {
        linkage = {
          status: 'partial',
          linked: 0,
          reason: 'local_linkage_failed',
          error: String(error?.message || 'ثبت اتصال محلی ناموفق بود').slice(0, 240),
        };
      }
    }
    const linkageComplete = !body?.sourceProductId || (linkage as any)?.status === 'linked';
    return responseJson(requestId, {
      step,
      status: readbackVerified && linkageComplete ? 'done' : 'partial',
      providerStatus: readbackVerified ? 'created' : 'accepted_unverified',
      businessStatus: readbackVerified && linkageComplete ? 'succeeded' : 'pending_reconciliation',
      failureCategory: readbackVerified && linkageComplete ? undefined : 'readback_mismatch',
      attempts: 1,
      productId,
      readbackVerified: readbackVerified && linkageComplete,
      remoteReadbackVerified: readbackVerified,
      readbackChecks,
      priceUnit: 'rial',
      variantResults,
      readback: readbackProduct,
      linkage,
      response: created,
    });
  } catch (error: any) {
    const status = error?.status >= 400 && error.status < 600 ? error.status : 502;
    return responseJson(
      requestId,
      {
        status: 'error',
        providerStatus: 'error',
        businessStatus: status === 429 || status >= 500 ? 'pending_reconciliation' : 'failed',
        failureCategory:
          status === 429
            ? 'rate_limit'
            : status === 401
              ? 'authentication'
              : status === 403
                ? 'authorization'
                : status >= 500
                  ? 'upstream'
                  : 'validation',
        attempts: 1,
        error: message(error),
        upstreamStatus: error?.status,
      },
      { status },
    );
  }
}
