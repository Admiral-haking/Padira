import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { getLiveInventory } from '@/services/wms/wmsService';
import { listBalances } from '@/services/wms/balanceService';
import { connectMongoose } from '@/lib/mongoose';
import WmsMovementModel from '@/business/model-access/wms/WmsMovement';

export const runtime = 'nodejs';

function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const str = value == null ? '' : String(value);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const lines = [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
  ];
  // Prepend BOM so Excel opens UTF-8 (Persian) correctly.
  return '﻿' + lines.join('\n');
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'wms:read');
    await connectMongoose();
    const kind = req.nextUrl.searchParams.get('kind') ?? 'inventory';
    let rows: Record<string, unknown>[] = [];

    if (kind === 'inventory') {
      const data = await getLiveInventory({ limit: 100, page: 1 });
      rows = (data.items as Record<string, unknown>[]).map((i) => ({
        title: i.title,
        sku: i.sku,
        barcode: i.barcode,
        quantity: i.quantity,
        lowStock: i.lowStock ? 'بله' : 'خیر',
      }));
    } else if (kind === 'balances') {
      const data = await listBalances({ limit: 100 });
      rows = (data.items as Record<string, unknown>[]).map((b) => ({
        warehouseCode: b.warehouseCode,
        binCode: b.binCode,
        title: b.title,
        sku: b.sku,
        barcode: b.barcode,
        lotNo: b.lotNo,
        status: b.status,
        quantity: b.quantity,
        reservedQuantity: b.reservedQuantity,
      }));
    } else if (kind === 'movements') {
      const items = await WmsMovementModel.find().sort({ createdAt: -1 }).limit(1000).lean().exec();
      rows = items.map((m) => ({
        date: m.createdAt ? new Date(m.createdAt).toISOString() : '',
        type: m.type,
        sku: m.sku,
        barcode: m.barcode,
        warehouseCode: m.warehouseCode,
        binCode: m.binCode,
        quantityDelta: m.quantityDelta,
        quantityAfter: m.quantityAfter,
      }));
    } else {
      return jsonError(400, 'نوع خروجی معتبر نیست.');
    }

    return new NextResponse(toCsv(rows), {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="wms-${kind}-${Date.now()}.csv"`,
      },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در خروجی گرفتن.');
  }
}
