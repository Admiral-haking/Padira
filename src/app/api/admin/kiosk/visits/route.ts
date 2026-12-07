import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import WalkInVisitModel from '@/business/model-access/crm/WalkInVisit';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';

export const runtime = 'nodejs';

const PAGE_SIZE = 50;
const CSV_LIMIT = 20000;

function toCsv(rows: { phone: string; visitCount: number; smsSent: boolean; lastVisitAt: Date }[]) {
  const header = 'phone,visits,sms_sent,last_visit';
  const body = rows.map((row) => {
    // Excel reads a bare 09xxxxxxxxx as a number and eats the leading zero, so
    // the phone goes out as a quoted formula-safe string.
    const phone = `="${row.phone}"`;
    const last = new Date(row.lastVisitAt).toISOString();
    return `${phone},${row.visitCount},${row.smsSent ? 'yes' : 'no'},${last}`;
  });
  return [header, ...body].join('\n');
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    await connectMongoose();

    const siteKey = getSiteSettingsKey();
    const url = new URL(req.url);
    const format = url.searchParams.get('format');
    const search = (url.searchParams.get('q') ?? '').replace(/\D/g, '');
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);

    const filter: Record<string, unknown> = { siteKey };
    if (search) {
      filter.phone = { $regex: search };
    }

    if (format === 'csv') {
      const rows = await WalkInVisitModel.find(filter, {
        phone: 1,
        visitCount: 1,
        smsSent: 1,
        lastVisitAt: 1,
      })
        .sort({ lastVisitAt: -1 })
        .limit(CSV_LIMIT)
        .lean();

      const csv = toCsv(rows as never);
      const stamp = new Date().toISOString().slice(0, 10);
      return new NextResponse(`﻿${csv}`, {
        headers: {
          // BOM so Excel opens the Persian-adjacent export as UTF-8.
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="walk-in-visits-${stamp}.csv"`,
        },
      });
    }

    const [items, total] = await Promise.all([
      WalkInVisitModel.find(filter, { phone: 1, visitCount: 1, smsSent: 1, lastVisitAt: 1 })
        .sort({ lastVisitAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .lean(),
      WalkInVisitModel.countDocuments(filter),
    ]);

    return NextResponse.json({
      data: items.map((item) => ({
        id: String(item._id),
        phone: item.phone,
        visitCount: item.visitCount ?? 1,
        smsSent: Boolean(item.smsSent),
        lastVisitAt: item.lastVisitAt,
      })),
      meta: { total, page, pageSize: PAGE_SIZE, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) },
    });
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonError(error.status, error.message);
    }
    console.error('kiosk visits list failed', error);
    return jsonError(500, 'خواندن شماره‌ها انجام نشد.');
  }
}
