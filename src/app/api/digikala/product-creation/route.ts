import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { isInternalSyncWorkerRequest } from '@/lib/internal-worker-auth';
import { dgkOpenApiRequest, getDgkFriendlyErrorMessage } from '@/services/digikala/open-api';
import { verifyTransferReadback } from '@/services/digikala/transfer-readback';
import { resolveUniqueSupplierVariant } from '@/services/digikala/variant-lookup';
import { persistDigikalaProductCreationLinkage } from '@/services/marketplace/product-creation/linkage';
import { randomUUID } from 'node:crypto';
import {
  uploadDigikalaProductImages,
  type ProductImageUploadResult,
} from '@/services/digikala/product-image-upload';
import {
  mergeDigikalaThemeValues,
  validateDigikalaCreationFields,
} from '@/services/digikala/creation-contract';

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

type NewVariant = {
  supplier_code?: string;
  price?: number;
  stock?: number;
  warranty_id?: number;
  color_id?: number;
  size_id?: number;
  theme_values?: Array<{ theme_id: number; theme_value_id: number }>;
  sizes?: Array<{ id: string; value: number }>;
  is_active?: boolean;
  order_limit?: number;
  shipping_type?: string;
  lead_time?: number;
};

function dataOf(value: any): any {
  return value?.data?.data ?? value?.data ?? value;
}

function errorText(error: any): string {
  const friendly = getDgkFriendlyErrorMessage(error?.status, error?.data ?? error?.message);
  if (friendly !== 'خطای نامشخص دیجی‌کالا') return friendly;
  const value = error?.data ?? error?.message ?? error;
  const walk = (v: any): string[] => {
    if (typeof v === 'string') return v.trim() ? [v.trim()] : [];
    if (Array.isArray(v)) return v.flatMap(walk);
    if (!v || typeof v !== 'object') return [];
    return Object.entries(v).flatMap(([key, item]) =>
      key === 'message' ? walk(item) : walk(item),
    );
  };
  return [...new Set(walk(value))].slice(0, 8).join(' — ') || 'خطای نامشخص دیجی‌کالا';
}

function alreadyCreated(error: any) {
  return (
    error?.status === 400 &&
    /قبلا|قبلاً|already|exists|ساخته شده/i.test(JSON.stringify(error?.data ?? error?.message))
  );
}

function positiveInt(value: unknown, fallback = 0) {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.max(0, n) : fallback;
}

async function findVariant(vendorId: string, supplierCode: string) {
  const response = dataOf(
    await dgkOpenApiRequest({
      vendorId,
      method: 'GET',
      path: ['variants'],
      searchParams: new URLSearchParams({
        'search[search_term]': supplierCode,
        page: '1',
        size: '20',
      }),
    }),
  );
  const items = Array.isArray(response?.items)
    ? response.items
    : Array.isArray(response)
      ? response
      : [];
  const resolved = resolveUniqueSupplierVariant<Record<string, any>>(items, supplierCode);
  if (resolved.ambiguous) {
    throw new Error(
      `کد فروشنده در دیجی‌کالا چند رکورد دارد و read-back ایمن نیست: ${supplierCode}`,
    );
  }
  return resolved.match;
}

function isVariantReadbackValid(readback: any, variant: NewVariant): boolean {
  return verifyTransferReadback(readback, {
    stock: variant.stock ?? 0,
    priceRial: (variant.price ?? 0) * 10,
    active: variant.is_active !== false,
  }).verified;
}

export async function POST(req: NextRequest) {
  const workerRequest = isInternalSyncWorkerRequest(req);
  const requestId = req.headers.get('x-request-id')?.trim().slice(0, 128) || randomUUID();
  if (!workerRequest) await requirePermission(req, 'products:write');
  let body: any;
  try {
    body = await req.json();
  } catch {
    return responseJson(requestId, { error: 'JSON نامعتبر است' }, { status: 400 });
  }

  const vendorId = String(body?.vendorId ?? '').trim();
  const categoryId = positiveInt(body?.categoryId);
  const step = body?.step === 'submit' ? 'submit' : 'preview';
  const variants: NewVariant[] = Array.isArray(body?.variants) ? body.variants : [];
  if (!vendorId || !categoryId)
    return responseJson(requestId, { error: 'vendorId و categoryId الزامی است' }, { status: 400 });

  const results: any[] = [];
  try {
    const category = dataOf(
      await dgkOpenApiRequest({
        vendorId,
        method: 'GET',
        path: ['product-creation', 'category', String(categoryId), 'validation'],
      }),
    );
    const bind = category?.bind ?? {};
    const categoryData = bind?.category_data ?? {};
    if (category?.isValid === false || category?.is_valid === false) {
      return NextResponse.json(
        {
          stage: 'category',
          error: 'دسته برای این فروشنده مجاز نیست',
          details: category?.errors ?? bind,
        },
        { status: 422 },
      );
    }
    if (
      categoryData?.categoryTheme &&
      !['no_color_no_size', 'colored', 'sized'].includes(categoryData.categoryTheme)
    ) {
      return NextResponse.json(
        { stage: 'category', error: 'نوع تنوع دسته از قرارداد دیجی‌کالا پشتیبانی نمی‌شود' },
        { status: 422 },
      );
    }

    const normalizedVariants = variants.map((v) => ({
      supplier_code: String(v?.supplier_code ?? '').trim() || undefined,
      price: positiveInt(v?.price),
      stock: positiveInt(v?.stock),
      warranty_id: positiveInt(v?.warranty_id) || undefined,
      color_id: positiveInt(v?.color_id) || undefined,
      size_id: positiveInt(v?.size_id) || undefined,
      theme_values: Array.isArray(v?.theme_values) ? v.theme_values : undefined,
      sizes: Array.isArray(v?.sizes) ? v.sizes : undefined,
      is_active: v?.is_active !== false,
      order_limit: Math.max(1, positiveInt(v?.order_limit, 1)),
      shipping_type: v?.shipping_type || 'digikala',
      lead_time: positiveInt(v?.lead_time, 1),
    }));
    const theme = String(categoryData?.categoryTheme ?? 'no_color_no_size');
    const invalidThemeRows = normalizedVariants.flatMap((variant, index) => {
      const errors: string[] = [];
      if (theme === 'colored' && !variant.color_id && !variant.theme_values?.length)
        errors.push('color_id یا theme_values لازم است');
      if (theme === 'sized' && !variant.size_id && !variant.theme_values?.length)
        errors.push('size_id یا theme_values لازم است');
      if (!variant.supplier_code) errors.push('supplier_code برای read-back الزامی است');
      if (!variant.price) errors.push('price باید بیشتر از صفر باشد');
      return errors.length ? [{ index, errors }] : [];
    });
    if (invalidThemeRows.length)
      return NextResponse.json(
        { stage: 'variants', error: 'اطلاعات تنوع کامل نیست', rows: invalidThemeRows },
        { status: 422 },
      );
    if (step === 'preview') {
      return responseJson(requestId, {
        step,
        valid: true,
        category: { id: categoryId, bind },
        variants: normalizedVariants,
        providerStatus: 'validated',
        businessStatus: 'accepted',
        failureCategory: undefined,
        attempts: 0,
      });
    }
    if (!normalizedVariants.length)
      return NextResponse.json({ error: 'حداقل یک تنوع لازم است' }, { status: 400 });
    if (!body?.brandId)
      return NextResponse.json({ stage: 'detail', error: 'brandId الزامی است' }, { status: 422 });

    const detail = dataOf(
      await dgkOpenApiRequest({
        vendorId,
        method: 'POST',
        path: ['product-creation', 'product', 'detail', 'validation'],
        body: {
          category_id: categoryId,
          brand_id: body.brandId,
          model: body.model,
          is_iranian: Boolean(body.isIranian),
          fake: Boolean(body.fake),
          description: body.description,
          advantages: body.advantages,
          disadvantages: body.disadvantages,
          package_width: body.packageWidth,
          package_height: body.packageHeight,
          package_length: body.packageLength,
          package_weight: body.packageWeight,
          draft_product_id: body.draftProductId,
        },
      }),
    );
    if (detail?.is_valid === false)
      return NextResponse.json(
        { stage: 'detail', error: 'اطلاعات پایه معتبر نیست', details: detail.errors ?? detail },
        { status: 422 },
      );
    const draftId = positiveInt(detail?.draft_product_id ?? body.draftProductId);
    if (!draftId)
      return NextResponse.json(
        { stage: 'detail', error: 'شناسه پیش‌نویس از دیجی‌کالا دریافت نشد' },
        { status: 502 },
      );

    const attrs = Array.isArray(body.attributes) ? body.attributes : [];
    const imageUpload: ProductImageUploadResult = await uploadDigikalaProductImages(
      vendorId,
      body.imageUrls,
    );
    const uploadedImageIds = imageUpload.ids;
    const photosDetail =
      body.photosDetail && typeof body.photosDetail === 'object' ? { ...body.photosDetail } : {};
    if (uploadedImageIds.length) {
      photosDetail.main_image = uploadedImageIds[0];
      photosDetail.order = uploadedImageIds.join(',');
      photosDetail.images = uploadedImageIds.map((id) => ({ encrypted_id: id, active: true }));
    }
    if (
      !photosDetail.main_image ||
      !Array.isArray(photosDetail.images) ||
      !photosDetail.images.length
    ) {
      return NextResponse.json(
        {
          stage: 'images',
          error: 'تصویر اصلی و فهرست تصاویر برای ثبت کالا الزامی است',
          imageSummary: imageUpload,
        },
        { status: 422 },
      );
    }
    const required = dataOf(
      await dgkOpenApiRequest({
        vendorId,
        method: 'GET',
        path: ['product-creation', 'attributes', String(categoryId)],
      }),
    );
    const missing = Object.values(required?.category_group_attributes ?? {})
      .flatMap((group: any) => Object.values(group?.attributes ?? {}))
      .filter(
        (a: any) =>
          a?.required &&
          !attrs.some(
            (x: any) => String(x?.id) === String(a.id) && x?.value !== undefined && x?.value !== '',
          ),
      )
      .map((a: any) => a.title ?? a.id);
    if (missing.length)
      return NextResponse.json(
        { stage: 'attributes', error: 'ویژگی‌های اجباری کامل نشده‌اند', missing },
        { status: 422 },
      );
    await dgkOpenApiRequest({
      vendorId,
      method: 'POST',
      path: ['product-creation', 'attributes'],
      body: {
        draft_product_id: draftId,
        length: body.length,
        width: body.width,
        height: body.height,
        weight: body.weight,
        attributes: attrs,
      },
    });
    const saved = dataOf(
      await dgkOpenApiRequest({
        vendorId,
        method: 'POST',
        path: ['product-creation', 'save'],
        body: {
          category_id: categoryId,
          draft_product_id: draftId,
          use_temp_images: uploadedImageIds.length > 0 || Boolean(body.useTempImages),
          only_b2b: false,
          photos_detail: photosDetail,
        },
      }),
    );
    const productId = positiveInt(saved?.product_id ?? saved?.data?.product_id);
    if (!productId)
      return NextResponse.json(
        { stage: 'save', error: 'شناسه کالای نهایی دریافت نشد', draftId },
        { status: 502 },
      );
    const config = dataOf(
      await dgkOpenApiRequest({
        vendorId,
        method: 'GET',
        path: ['variants', 'creation', String(productId)],
      }),
    );
    const creationThemes = Array.isArray(config?.themes) ? config.themes : [];
    const sizeThemeId = positiveInt(
      creationThemes.find((theme: any) => theme?.themeType === 'sized')?.id,
    );
    const colorThemeId = positiveInt(
      creationThemes.find((theme: any) => theme?.themeType === 'colored')?.id,
    );
    const sizeGuideConfig = Array.isArray(config?.size_guide?.config)
      ? config.size_guide.config
      : [];
    const sizeGuideRequired = config?.size_guide?.is_required_on_create === true;
    const configTheme = String(config?.variant_theme ?? theme);
    for (const variant of normalizedVariants) {
      try {
        const mergedThemeValues = mergeDigikalaThemeValues(variant.theme_values, []);
        const fieldIssues = validateDigikalaCreationFields({
          variantTheme: configTheme,
          sizeThemeId,
          colorThemeId,
          sizeId: variant.size_id,
          colorId: variant.color_id,
          themes: creationThemes,
          themeValues: mergedThemeValues,
          sizeGuideRequired,
          sizeGuideConfig,
          sizeGuideValues: variant.sizes,
        });
        if (fieldIssues.length) {
          results.push({
            supplier_code: variant.supplier_code,
            status: 'validation_failed',
            verified: false,
            fieldErrors: fieldIssues,
            message: fieldIssues.map((issue) => issue.message).join(' — '),
          });
          continue;
        }
        const existing = await findVariant(vendorId, variant.supplier_code!);
        if (existing) {
          const verified = isVariantReadbackValid(existing, variant);
          results.push({
            supplier_code: variant.supplier_code,
            status: verified ? 'already_exists' : 'readback_mismatch',
            verified,
            product_variant_id: existing.product_variant_id ?? existing.id,
            active: existing.active ?? existing.is_active,
            expected: { stock: variant.stock, priceRial: (variant.price ?? 0) * 10 },
          });
          continue;
        }
        const created = await dgkOpenApiRequest({
          vendorId,
          method: 'POST',
          path: ['variants', 'creation', String(productId)],
          body: {
            ...variant,
            ...(mergedThemeValues.length ? { theme_values: mergedThemeValues } : {}),
            price: variant.price * 10,
            marketplace_seller_stock: variant.stock,
            site: 'digikala',
            warranty_id: variant.warranty_id ?? config?.warranty_options?.[0]?.id,
          },
        });
        let readback: any;
        for (let attempt = 1; attempt <= 3 && !readback; attempt += 1) {
          if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
          const candidate = await findVariant(vendorId, variant.supplier_code!);
          if (candidate && isVariantReadbackValid(candidate, variant)) readback = candidate;
        }
        results.push({
          supplier_code: variant.supplier_code,
          status: readback ? 'created' : 'accepted_unverified',
          verified: Boolean(readback),
          product_variant_id: readback?.product_variant_id ?? readback?.id,
          expected: { stock: variant.stock, priceRial: (variant.price ?? 0) * 10 },
          response: dataOf(created),
        });
      } catch (error: any) {
        if (alreadyCreated(error) && variant.supplier_code) {
          const existing = await findVariant(vendorId, variant.supplier_code).catch(
            () => undefined,
          );
          const verified = Boolean(existing && isVariantReadbackValid(existing, variant));
          results.push({
            supplier_code: variant.supplier_code,
            status: verified ? 'already_exists' : 'error',
            verified,
            message: verified
              ? 'این تنوع قبلاً ساخته شده و read-back تأیید شد'
              : existing
                ? 'تنوع وجود دارد اما موجودی یا قیمت read-back با درخواست برابر نیست'
                : 'دیجی‌کالا گفت تنوع تکراری است اما read-back آن پیدا نشد',
            expected: { stock: variant.stock, priceRial: (variant.price ?? 0) * 10 },
          });
        } else
          results.push({
            supplier_code: variant.supplier_code,
            status: 'error',
            message: errorText(error),
            upstreamStatus: error?.status,
          });
      }
    }
    let linkage: unknown;
    if (body?.sourceProductId) {
      try {
        linkage = await persistDigikalaProductCreationLinkage({
          sourceProductId: String(body.sourceProductId),
          vendorId,
          remoteProductId: productId,
          results,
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
    const remoteVerified = results.length > 0 && results.every((r) => r.verified === true);
    const imageUploadComplete =
      imageUpload.requested === 0 ||
      (imageUpload.uploaded === imageUpload.requested &&
        imageUpload.failed === 0 &&
        imageUpload.skipped === 0);
    const linkageComplete = !body?.sourceProductId || (linkage as any)?.status === 'linked';
    const operationVerified = remoteVerified && linkageComplete && imageUploadComplete;
    return responseJson(requestId, {
      step,
      status: operationVerified ? 'done' : 'partial',
      providerStatus: remoteVerified ? 'created' : 'accepted_unverified',
      businessStatus: operationVerified ? 'succeeded' : 'pending_reconciliation',
      failureCategory: operationVerified
        ? undefined
        : imageUploadComplete
          ? 'readback_mismatch'
          : 'image_upload',
      attempts: 1,
      stages: {
        category: 'validated',
        detail: 'validated',
        attributes: 'validated',
        product: 'created',
        config: 'loaded',
      },
      productId,
      draftId,
      variants: results,
      variantResults: results,
      readbackVerified: operationVerified,
      remoteReadbackVerified: remoteVerified,
      imageSummary: imageUpload,
      readbackChecks: results.map((row) => ({
        supplierCode: row.supplier_code,
        verified: row.verified === true,
      })),
      linkage,
    });
  } catch (error: any) {
    const status = error?.status >= 400 && error.status < 600 ? error.status : 502;
    return responseJson(
      requestId,
      {
        stage: 'upstream',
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
        error: errorText(error),
        upstreamStatus: error?.status,
        readbackChecks: results.map((row) => ({
          supplierCode: row.supplier_code,
          verified: row.verified === true,
        })),
        variantResults: results,
        vendorId,
        action:
          status === 401 || status === 403
            ? 'reauthorize_vendor_scopes'
            : status === 429
              ? 'retry_after_rate_limit'
              : status === 504
                ? 'read_back_before_retry'
                : 'correct_input',
        results,
      },
      { status },
    );
  }
}
