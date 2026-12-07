import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import {
  loadDigikalaImportProductType,
  validateDigikalaImportDraftAgainstType,
} from '@/services/catalog/digikala-import-validation';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  await requirePermission(req, 'products:write');

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { valid: false, code: 'INVALID_JSON', error: 'بدنه درخواست معتبر نیست.' },
      { status: 400 },
    );
  }

  const draft = body?.draft;
  const productTypeId = String(draft?.productTypeId ?? '').trim();
  if (!productTypeId) {
    return NextResponse.json(
      {
        valid: false,
        code: 'PRODUCT_TYPE_REQUIRED',
        error: 'نوع محصول برای اعتبارسنجی وارد نشده است.',
        issues: [{ path: ['productTypeId'], message: 'نوع محصول الزامی است.' }],
      },
      { status: 422 },
    );
  }

  try {
    await connectMongoose();
    const productType = await loadDigikalaImportProductType(productTypeId);
    if (!productType) {
      return NextResponse.json(
        {
          valid: false,
          code: 'PRODUCT_TYPE_NOT_FOUND',
          error: 'نوع محصول در کاتالوگ پیدا نشد.',
          issues: [{ path: ['productTypeId'], message: 'نوع محصول معتبر نیست.' }],
        },
        { status: 422 },
      );
    }

    const result = validateDigikalaImportDraftAgainstType(draft, productType);
    if (!result.valid) {
      return NextResponse.json(
        {
          valid: false,
          code: 'PRODUCT_IMPORT_VALIDATION_FAILED',
          error: 'پیش‌نویس واردشده با قرارداد ثبت محصول سازگار نیست.',
          issues: result.issues,
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      valid: true,
      draft: result.draft,
      repairedCatalogueValues: result.repairedCatalogueValues,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        valid: false,
        code: 'PRODUCT_IMPORT_VALIDATION_ERROR',
        error: error?.message || 'اعتبارسنجی محصول انجام نشد.',
      },
      { status: 500 },
    );
  }
}
