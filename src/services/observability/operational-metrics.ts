import MarketplaceInventoryMovementModel from '@/models/inventory/MarketplaceInventoryMovement';
import { BaleNotificationLogModel } from '@/models/notifications/BaleNotificationLog';
import { SyncJobModel } from '@/models/sync/job';

/**
 * Aggregates for the monitoring endpoint. Everything here answers a question an
 * operator currently has to reconstruct by hand from logs: how often did we
 * oversell today, which channel is bleeding stock, is a sync service getting
 * slower, and are the alerts we rely on actually being delivered.
 */

export type ChannelShortfall = {
  channel: string;
  /** Ledger rows in the window that could not be applied in full. */
  events: number;
  /** Units that had to be sold without stock behind them. */
  units: number;
};

export type SyncDurationStat = {
  type: string;
  runs: number;
  averageSeconds: number;
  maxSeconds: number;
};

export type AlertDeliveryStat = {
  status: string;
  count: number;
};

export type OperationalMetrics = {
  windowHours: number;
  /** Ledger rows with a shortfall — i.e. confirmed oversell events. */
  oversellEvents: number;
  oversellUnits: number;
  shortfallByChannel: ChannelShortfall[];
  syncDurations: SyncDurationStat[];
  alertDelivery: AlertDeliveryStat[];
  generatedAt: string;
};

function windowStart(hours: number): Date {
  return new Date(Date.now() - hours * 3600_000);
}

/**
 * Oversell is counted from the inventory ledger rather than from alert logs: an
 * alert can be deduped, throttled, or fail to send, but a shortfall row is
 * written inside the same transaction that applied the sale.
 */
async function shortfallByChannel(since: Date): Promise<ChannelShortfall[]> {
  const rows = await MarketplaceInventoryMovementModel.aggregate<{
    _id: string;
    events: number;
    units: number;
  }>([
    { $match: { createdAt: { $gte: since } } },
    { $unwind: '$adjustments' },
    { $match: { 'adjustments.shortfall': { $gt: 0 } } },
    {
      $group: {
        _id: '$channel',
        events: { $sum: 1 },
        units: { $sum: '$adjustments.shortfall' },
      },
    },
    { $sort: { units: -1 } },
  ]).exec();

  return rows.map((row) => ({
    channel: String(row._id ?? 'unknown'),
    events: Number(row.events ?? 0),
    units: Math.round(Number(row.units ?? 0) * 1000) / 1000,
  }));
}

async function syncDurations(since: Date): Promise<SyncDurationStat[]> {
  const rows = await SyncJobModel.aggregate<{
    _id: string;
    runs: number;
    avgMs: number;
    maxMs: number;
  }>([
    {
      $match: {
        status: 'succeeded',
        finishedAt: { $gte: since },
        durationMs: { $gt: 0 },
      },
    },
    {
      $group: {
        _id: '$type',
        runs: { $sum: 1 },
        avgMs: { $avg: '$durationMs' },
        maxMs: { $max: '$durationMs' },
      },
    },
    { $sort: { _id: 1 } },
  ]).exec();

  return rows.map((row) => ({
    type: String(row._id ?? 'unknown'),
    runs: Number(row.runs ?? 0),
    averageSeconds: Math.round((Number(row.avgMs ?? 0) / 1000) * 100) / 100,
    maxSeconds: Math.round((Number(row.maxMs ?? 0) / 1000) * 100) / 100,
  }));
}

async function alertDelivery(since: Date): Promise<AlertDeliveryStat[]> {
  const rows = await BaleNotificationLogModel.aggregate<{ _id: string; count: number }>([
    { $match: { createdAt: { $gte: since } } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]).exec();

  return rows.map((row) => ({
    status: String(row._id ?? 'unknown'),
    count: Number(row.count ?? 0),
  }));
}

export async function getOperationalMetrics(windowHours = 24): Promise<OperationalMetrics> {
  const hours = Math.min(Math.max(Math.floor(windowHours), 1), 24 * 30);
  const since = windowStart(hours);

  const [shortfall, durations, delivery] = await Promise.all([
    shortfallByChannel(since),
    syncDurations(since),
    alertDelivery(since),
  ]);

  return {
    windowHours: hours,
    oversellEvents: shortfall.reduce((sum, row) => sum + row.events, 0),
    oversellUnits: Math.round(shortfall.reduce((sum, row) => sum + row.units, 0) * 1000) / 1000,
    shortfallByChannel: shortfall,
    syncDurations: durations,
    alertDelivery: delivery,
    generatedAt: new Date().toISOString(),
  };
}
