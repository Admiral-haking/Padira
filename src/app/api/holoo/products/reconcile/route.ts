import { NextRequest, NextResponse } from 'next/server';

import { listHolooProducts, updateHolooProduct } from '@/holoo';
import { holooVariantName } from '@/services/holoo/variant-name';
import { holooErrorResponse } from '@/holoo/http';
import ProductModel from '@/business/model-access/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';

export const runtime = 'nodejs';

/** Site price (toman) → Holoo price (rial). */
const toRial = (toman: number) => Math.round((Number(toman) || 0) * 10);

type Status = 'missing' | 'mismatch' | 'ok';

type Row = {
  ref: string; // sku
  barcode: string;
  name: string;
  holooName: string | null;
  status: Status;
  erpcode: string | null;
  sitePrice: number; // ریال
  holooPrice: number | null; // ریال
  siteFew: number;
  holooFew: number | null;
  diffs: string[]; // human reasons for mismatch
};

/**
 * GET /api/holoo/products/reconcile — compare site catalog against Holoo so the
 * admin can recover from a partial batch (e.g. after a 504): which products are
 * MISSING in Holoo, which have MISMATCHED price, and which are OK.
 *
 * Read-only. Fixing is done by re-running the batch endpoint with the rows the
 * admin chooses (it creates missing and updates existing price; inventory is
 * not pushed from site to Holoo).
 *
 * query: status (active|draft|archived, default active), limit, skip
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  const sp = req.nextUrl.searchParams;
  // status="all" (default) reconciles every product regardless of publish state.
  const statusRaw = sp.get('status') || 'all';
  const statusFilter = ['active', 'draft', 'archived'].includes(statusRaw)
    ? { status: statusRaw }
    : {};
  const limit = Math.min(10000, Math.max(1, Number(sp.get('limit')) || 2000));
  const skip = Math.max(0, Number(sp.get('skip')) || 0);

  try {
    await connectMongoose();

    // Site catalog: active variants with a barcode.
    const products = await ProductModel.find(
      { ...statusFilter, 'variants.barcode': { $exists: true, $ne: '' } },
      {
        title: 1,
        'variants.barcode': 1,
        'variants.sku': 1,
        'variants.price': 1,
        'variants.active': 1,
        'variants.inventory': 1,
        'variants.attributeValues': 1,
      },
    )
      .skip(skip)
      .limit(limit)
      .lean();

    // Holoo products, mapped by accounting code (= barcode).
    const holooProducts = await listHolooProducts({});
    const holooByCode = new Map<
      string,
      { ErpCode: string; Name?: string; SellPrice?: string; Few?: string }
    >();
    for (const p of holooProducts) {
      const code = String(p.Code || '').trim();
      if (code) holooByCode.set(code, p);
    }

    const rows: Row[] = [];
    for (const p of products as any[]) {
      for (const v of p.variants ?? []) {
        const barcode = String(v?.barcode ?? '').trim();
        if (!barcode) continue; // include inactive variants (they appear in invoices)

        const sitePrice = toRial(Number(v?.price?.amount ?? 0));
        const siteFew = Math.max(0, Number(v?.inventory?.quantity ?? 0) || 0);
        const holoo = holooByCode.get(barcode);

        const name = holooVariantName(String(p?.title ?? ''), v);

        if (!holoo) {
          rows.push({
            ref: String(v?.sku ?? barcode),
            barcode,
            name,
            holooName: null,
            status: 'missing',
            erpcode: null,
            sitePrice,
            holooPrice: null,
            siteFew,
            holooFew: null,
            diffs: ['در هلو موجود نیست'],
          });
          continue;
        }

        const holooPrice = Math.round(Number(holoo.SellPrice ?? 0) || 0);
        const holooFew = Math.round(Number(holoo.Few ?? 0) || 0);
        const holooName = String(holoo.Name ?? '').trim();
        const diffs: string[] = [];
        if (holooPrice !== sitePrice)
          diffs.push(`قیمت: سایت ${sitePrice} / هلو ${holooPrice} (ریال)`);
        if (holooName !== name) diffs.push(`عنوان: ${holooName || 'خالی'} → ${name}`);

        rows.push({
          ref: String(v?.sku ?? barcode),
          barcode,
          name,
          holooName,
          status: diffs.length ? 'mismatch' : 'ok',
          erpcode: holoo.ErpCode,
          sitePrice,
          holooPrice,
          siteFew,
          holooFew,
          diffs,
        });
      }
    }

    const summary = {
      total: rows.length,
      missing: rows.filter((r) => r.status === 'missing').length,
      mismatch: rows.filter((r) => r.status === 'mismatch').length,
      ok: rows.filter((r) => r.status === 'ok').length,
      holooTotal: holooByCode.size,
    };

    return NextResponse.json({ summary, rows });
  } catch (error) {
    return holooErrorResponse(error, req.nextUrl.pathname, req.method);
  }
}

type ApplyResult = {
  total: number;
  succeeded: number;
  failed: number;
  skipped: number;
  errors: string[];
};

function errText(error: unknown): string {
  return error instanceof Error ? error.message : String(error || 'unknown_error');
}

function looksDuplicateName(error: unknown): boolean {
  const msg = errText(error).toLowerCase();
  return msg.includes('duplicate') || msg.includes('تکرار') || msg.includes('تکراری');
}

async function rowsForBarcodes(barcodes: string[]): Promise<Row[]> {
  const unique = Array.from(new Set(barcodes.map((x) => String(x || '').trim()).filter(Boolean)));
  if (!unique.length) return [];

  const products = await ProductModel.find(
    { 'variants.barcode': { $in: unique } },
    {
      title: 1,
      'variants.barcode': 1,
      'variants.sku': 1,
      'variants.price': 1,
      'variants.active': 1,
      'variants.inventory': 1,
      'variants.attributeValues': 1,
    },
  ).lean();

  const holooProducts = await Promise.all(unique.map((code) => listHolooProducts({ code })));
  const holooByCode = new Map<
    string,
    { ErpCode: string; Name?: string; SellPrice?: string; Few?: string }
  >();
  for (const list of holooProducts) {
    for (const p of list) {
      const code = String(p.Code || '').trim();
      if (code && unique.includes(code)) holooByCode.set(code, p);
    }
  }

  const rows: Row[] = [];
  for (const p of products as any[]) {
    for (const v of p.variants ?? []) {
      const barcode = String(v?.barcode ?? '').trim();
      if (!unique.includes(barcode)) continue;
      const sitePrice = toRial(Number(v?.price?.amount ?? 0));
      const siteFew = Math.max(0, Number(v?.inventory?.quantity ?? 0) || 0);
      const holoo = holooByCode.get(barcode);
      const name = holooVariantName(String(p?.title ?? ''), v);
      if (!holoo) {
        rows.push({
          ref: String(v?.sku ?? barcode),
          barcode,
          name,
          holooName: null,
          status: 'missing',
          erpcode: null,
          sitePrice,
          holooPrice: null,
          siteFew,
          holooFew: null,
          diffs: ['در هلو موجود نیست'],
        });
        continue;
      }
      const holooPrice = Math.round(Number(holoo.SellPrice ?? 0) || 0);
      const holooFew = Math.round(Number(holoo.Few ?? 0) || 0);
      const holooName = String(holoo.Name ?? '').trim();
      const diffs: string[] = [];
      if (holooPrice !== sitePrice) diffs.push('قیمت ناهماهنگ است');
      if (holooName !== name) diffs.push('عنوان ناهماهنگ است');
      rows.push({
        ref: String(v?.sku ?? barcode),
        barcode,
        name,
        holooName,
        status: diffs.length ? 'mismatch' : 'ok',
        erpcode: holoo.ErpCode,
        sitePrice,
        holooPrice,
        siteFew,
        holooFew,
        diffs,
      });
    }
  }
  return rows;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'بدنه درخواست نامعتبر است');
  }

  const action = String(body?.action || '');
  const barcodes = Array.isArray(body?.barcodes)
    ? body.barcodes.map((x: unknown) => String(x || '').trim()).filter(Boolean)
    : [];
  if (action !== 'fixTitles') {
    return jsonError(400, 'عملیات نامعتبر است');
  }
  if (!barcodes.length) return jsonError(400, 'هیچ بارکدی برای اصلاح ارسال نشده است');

  try {
    await connectMongoose();
    const rows = await rowsForBarcodes(barcodes);
    const result: ApplyResult = {
      total: rows.length,
      succeeded: 0,
      failed: 0,
      skipped: 0,
      errors: [],
    };

    for (const row of rows) {
      if (!row.erpcode || row.holooName === row.name) {
        result.skipped += 1;
        continue;
      }
      try {
        await updateHolooProduct({
          id: row.ref,
          erpcode: row.erpcode,
          code: row.barcode,
          name: row.name,
        });
        result.succeeded += 1;
      } catch (error) {
        if (looksDuplicateName(error) && row.ref && !row.name.endsWith(` - ${row.ref}`)) {
          try {
            await updateHolooProduct({
              id: row.ref,
              erpcode: row.erpcode,
              code: row.barcode,
              name: `${row.name} - ${row.ref}`.slice(0, 150),
            });
            result.succeeded += 1;
            continue;
          } catch (retryError) {
            result.failed += 1;
            result.errors.push(`${row.barcode}: ${errText(retryError)}`);
            continue;
          }
        }
        result.failed += 1;
        result.errors.push(`${row.barcode}: ${errText(error)}`);
      }
    }

    return NextResponse.json(result);
  } catch (error) {
    return holooErrorResponse(error, req.nextUrl.pathname, req.method);
  }
}
