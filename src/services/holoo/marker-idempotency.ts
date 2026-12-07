import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import ServiceInfoModel from '@/models/settings/serviceInfo';

/**
 * Integrity of the Holoo marker table — the only thing standing between a
 * retry and a duplicate accounting document.
 *
 * The whole sync is idempotent *because* one document maps to exactly one
 * marker holding exactly one Holoo erpcode. Nothing ever checked that this
 * held: if two markers ended up carrying the same erpcode, two store documents
 * are pointing at one Holoo invoice, and if a marker has a `syncedAt` but no
 * erpcode, the sweep considers it done while Holoo never accepted it.
 */

const MARKER_PREFIXES = ['invoice:', 'return:', 'tracker:', 'tracker-return:'] as const;

export type MarkerIssueKind =
  /** Two or more markers claim the same Holoo document. */
  | 'duplicate_erpcode'
  /** Marked as synced, but no Holoo erpcode was ever stored. */
  | 'synced_without_erpcode'
  /** Holoo rejected it as a duplicate and reconciliation never resolved it. */
  | 'unresolved_conflict'
  /** Marked permanently skipped without recording why. */
  | 'skipped_without_reason';

export type MarkerIssue = {
  kind: MarkerIssueKind;
  /** The marker ids involved; more than one only for duplicate_erpcode. */
  markerKeys: string[];
  erpcode?: string;
  detail: string;
};

export type MarkerIdempotencyReport = {
  scanned: number;
  byKind: { invoices: number; returns: number; trackers: number };
  synced: number;
  skipped: number;
  issues: MarkerIssue[];
  stats: Record<MarkerIssueKind, number>;
  generatedAt: string;
};

type MarkerData = {
  erpcode?: string;
  number?: string;
  syncedAt?: number;
  skipped?: boolean;
  reason?: string;
  conflict?: boolean;
  reconciled?: boolean;
};

function kindOf(id: string): keyof MarkerIdempotencyReport['byKind'] | undefined {
  if (id.startsWith('invoice:')) return 'invoices';
  if (id.startsWith('return:') || id.startsWith('tracker-return:')) return 'returns';
  if (id.startsWith('tracker:')) return 'trackers';
  return undefined;
}

export async function getMarkerIdempotencyReport(limit = 50): Promise<MarkerIdempotencyReport> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 500);
  const rows = await ServiceInfoModel.find(
    {
      service: 'holoo',
      vendorId: HOLOO_CONNECTION_ID,
      id: { $regex: `^(${MARKER_PREFIXES.map((p) => p.replace(':', '')).join('|')}):` },
    },
    { id: 1, data: 1 },
  )
    .lean()
    .exec();

  const report: MarkerIdempotencyReport = {
    scanned: 0,
    byKind: { invoices: 0, returns: 0, trackers: 0 },
    synced: 0,
    skipped: 0,
    issues: [],
    stats: {
      duplicate_erpcode: 0,
      synced_without_erpcode: 0,
      unresolved_conflict: 0,
      skipped_without_reason: 0,
    },
    generatedAt: new Date().toISOString(),
  };

  const byErpcode = new Map<string, string[]>();

  for (const row of rows) {
    const id = String((row as { id?: string }).id ?? '');
    const kind = kindOf(id);
    if (!kind) continue;
    const data = ((row as { data?: unknown }).data ?? {}) as MarkerData;

    report.scanned += 1;
    report.byKind[kind] += 1;

    const erpcode = String(data.erpcode ?? '').trim();
    if (erpcode) {
      report.synced += 1;
      byErpcode.set(erpcode, [...(byErpcode.get(erpcode) ?? []), id]);
    }
    if (data.skipped === true) {
      report.skipped += 1;
      if (!String(data.reason ?? '').trim()) {
        report.issues.push({
          kind: 'skipped_without_reason',
          markerKeys: [id],
          detail: 'این سند برای همیشه رد شده ولی دلیلی ثبت نشده؛ قابل بازبینی نیست.',
        });
      }
      continue;
    }

    if (data.conflict === true && data.reconciled !== true && !erpcode) {
      report.issues.push({
        kind: 'unresolved_conflict',
        markerKeys: [id],
        detail: 'هلو این سند را تکراری اعلام کرده و تطبیق خودکار به نتیجه نرسیده است.',
      });
      continue;
    }

    // A syncedAt with no erpcode is the dangerous one: the sweep will never
    // retry this document, yet Holoo has no record of it.
    if (!erpcode && Number(data.syncedAt ?? 0) > 0) {
      report.issues.push({
        kind: 'synced_without_erpcode',
        markerKeys: [id],
        detail:
          'نشان ثبت دارد ولی کد سند هلو ندارد؛ sweep دیگر سراغش نمی‌رود در حالی که در هلو ثبت نشده.',
      });
    }
  }

  for (const [erpcode, keys] of byErpcode) {
    if (keys.length < 2) continue;
    report.issues.push({
      kind: 'duplicate_erpcode',
      markerKeys: keys,
      erpcode,
      detail: `${keys.length} سند فروشگاه به یک سند هلو (${erpcode}) اشاره می‌کنند؛ یعنی یک سند دوبار ثبت یا اشتباه تطبیق داده شده است.`,
    });
  }

  for (const issue of report.issues) report.stats[issue.kind] += 1;
  // Duplicates first: they are the only kind that means money was double-counted.
  const order: MarkerIssueKind[] = [
    'duplicate_erpcode',
    'synced_without_erpcode',
    'unresolved_conflict',
    'skipped_without_reason',
  ];
  report.issues.sort((left, right) => order.indexOf(left.kind) - order.indexOf(right.kind));
  report.issues = report.issues.slice(0, safeLimit);

  return report;
}
