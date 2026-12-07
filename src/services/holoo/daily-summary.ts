import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import ServiceInfoModel from '@/models/settings/serviceInfo';

export type HolooDailySummary = {
  /** Documents whose Holoo marker was written today. */
  syncedToday: number;
  /** Marked as deliberately not sendable (with a reason) today. */
  skippedToday: number;
  /** Every marker still carrying a skip reason, regardless of age. */
  skippedTotal: number;
  /** The reasons behind today's skips, most frequent first. */
  topSkipReasons: Array<{ reason: string; count: number }>;
  byKind: { invoices: number; returns: number; trackers: number };
};

type MarkerData = {
  syncedAt?: number;
  skipped?: boolean;
  reason?: string;
};

function startOfToday(): number {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

function kindOf(id: string): keyof HolooDailySummary['byKind'] | undefined {
  if (id.startsWith('invoice:')) return 'invoices';
  if (id.startsWith('return:') || id.startsWith('tracker-return:')) return 'returns';
  if (id.startsWith('tracker:')) return 'trackers';
  return undefined;
}

/**
 * Today's Holoo bookkeeping, read from the same markers the invoice tab uses.
 * The dashboard shows what is *still pending*; this answers the other half —
 * what actually went through today and what was deliberately skipped, so a
 * quiet day caused by a broken connection is distinguishable from a quiet day
 * caused by no sales.
 */
export async function getHolooDailySummary(): Promise<HolooDailySummary> {
  const since = startOfToday();
  const markers = await ServiceInfoModel.find(
    {
      service: 'holoo',
      id: { $regex: '^(invoice:|return:|tracker:|tracker-return:)' },
      vendorId: HOLOO_CONNECTION_ID,
    },
    { id: 1, data: 1 },
  )
    .lean()
    .exec();

  const summary: HolooDailySummary = {
    syncedToday: 0,
    skippedToday: 0,
    skippedTotal: 0,
    topSkipReasons: [],
    byKind: { invoices: 0, returns: 0, trackers: 0 },
  };
  const reasonCounts = new Map<string, number>();

  for (const marker of markers) {
    const id = String((marker as { id?: string }).id ?? '');
    const data = ((marker as { data?: unknown }).data ?? {}) as MarkerData;
    const kind = kindOf(id);
    const skipped = data.skipped === true;

    if (skipped) summary.skippedTotal += 1;

    const at = Number(data.syncedAt ?? 0);
    if (!Number.isFinite(at) || at < since) continue;

    if (skipped) {
      summary.skippedToday += 1;
      const reason = String(data.reason ?? '').trim() || 'بدون دلیل ثبت‌شده';
      reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
      continue;
    }

    summary.syncedToday += 1;
    if (kind) summary.byKind[kind] += 1;
  }

  summary.topSkipReasons = Array.from(reasonCounts.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((left, right) => right.count - left.count)
    .slice(0, 5);

  return summary;
}

export function formatHolooDailySummaryLines(summary: HolooDailySummary): string[] {
  const fa = (value: number) => value.toLocaleString('fa-IR');
  const lines = [
    'وضعیت هلو امروز',
    `ثبت‌شده: ${fa(summary.syncedToday)} (فروش سایت ${fa(summary.byKind.invoices)} · مارکت‌پلیس ${fa(summary.byKind.trackers)} · برگشتی ${fa(summary.byKind.returns)})`,
    `ردشده امروز: ${fa(summary.skippedToday)}`,
  ];
  if (summary.skippedTotal > summary.skippedToday) {
    lines.push(`مجموع ردشده‌های باز: ${fa(summary.skippedTotal)}`);
  }
  for (const item of summary.topSkipReasons) {
    lines.push(`• ${item.reason} — ${fa(item.count)}`);
  }
  return lines;
}
