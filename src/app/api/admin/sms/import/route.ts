import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

import { requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import WalkInVisitModel from '@/business/model-access/crm/WalkInVisit';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';

export const runtime = 'nodejs';

const MAX_ROWS = 20_000;
const phoneHeaders = new Set(['phone', 'mobile', 'شماره', 'شماره موبایل', 'موبایل', 'تلفن']);
const consentHeaders = new Set([
  'consent',
  'marketingconsent',
  'رضایت',
  'رضایت پیامک',
  'رضایت تبلیغاتی',
]);

function normalizedHeader(value: unknown) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]/g, ' ');
}

function isConsent(value: unknown) {
  return ['1', 'true', 'yes', 'بله', 'بلی', 'موافق'].includes(
    String(value ?? '')
      .trim()
      .toLowerCase(),
  );
}

function parseFile(buffer: ArrayBuffer) {
  const workbook = XLSX.read(buffer, { type: 'array', raw: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ''];
  if (!sheet) throw new Error('فایل هیچ برگه‌ای ندارد.');
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  const headers = (rows[0] ?? []).map(normalizedHeader);
  const phoneIndex = headers.findIndex((header) => phoneHeaders.has(header));
  const consentIndex = headers.findIndex((header) => consentHeaders.has(header));
  if (phoneIndex < 0) throw new Error('ستون شماره موبایل پیدا نشد.');
  if (consentIndex < 0) throw new Error('ستون رضایت پیامک تبلیغاتی پیدا نشد.');
  const phones = new Set<string>();
  let invalid = 0;
  let withoutConsent = 0;
  for (const row of rows.slice(1, MAX_ROWS + 1)) {
    const phone = normalizeIranMobile(String(row?.[phoneIndex] ?? ''));
    if (!phone) {
      if (row?.some((value) => String(value ?? '').trim())) invalid += 1;
      continue;
    }
    if (!isConsent(row?.[consentIndex])) {
      withoutConsent += 1;
      continue;
    }
    phones.add(phone);
  }
  return { phones: [...phones], invalid, withoutConsent, truncated: rows.length - 1 > MAX_ROWS };
}

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:write');
    const form = await req.formData();
    const file = form.get('file');
    const mode = form.get('mode') === 'import' ? 'import' : 'preview';
    if (!(file instanceof File)) return jsonError(400, 'فایل CSV یا Excel ارسال نشده است.');
    if (file.size > 5 * 1024 * 1024) return jsonError(400, 'حجم فایل نباید بیش از ۵ مگابایت باشد.');
    const parsed = parseFile(await file.arrayBuffer());
    // The browser only needs aggregate information. Returning every imported
    // phone number here would unnecessarily expose personal data in DevTools.
    const summary = {
      recipientCount: parsed.phones.length,
      invalid: parsed.invalid,
      withoutConsent: parsed.withoutConsent,
      truncated: parsed.truncated,
    };
    if (mode === 'preview') return NextResponse.json({ data: { ...summary, imported: 0 } });
    await connectMongoose();
    const now = new Date();
    const siteKey = getSiteSettingsKey();
    const writes = parsed.phones.map((phone) => ({
      updateOne: {
        filter: { phone, siteKey },
        update: {
          $set: { marketingConsent: true, lastVisitAt: now },
          $setOnInsert: { phone, siteKey, visitCount: 1, smsSent: false },
        },
        upsert: true,
      },
    }));
    if (writes.length) await WalkInVisitModel.bulkWrite(writes, { ordered: false });
    return NextResponse.json({ data: { ...summary, imported: parsed.phones.length } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'ورود مخاطبان ناموفق بود.';
    return jsonError(400, message);
  }
}
