import { NextRequest, NextResponse } from 'next/server';

import { getHolooAutoSyncHealth } from '@/services/holoo/auto-sync-sweep';
import { listStandaloneSyncJobs } from '@/services/sync/worker-control-client';
import { getOperationalMetrics } from '@/services/observability/operational-metrics';

export const runtime = 'nodejs';

/**
 * Prometheus-format sync metrics for server monitoring.
 *
 * Public route (whitelisted in middleware) so a scraper can reach it; if
 * METRICS_TOKEN is set it must be supplied as ?token= or Authorization: Bearer.
 * Only aggregate counts/durations are exposed — no order or customer data.
 */
function metricsAuthStatus(req: NextRequest): 'authorized' | 'unauthorized' | 'not_configured' {
  const expected = process.env.METRICS_TOKEN;
  if (!expected) {
    return process.env.NODE_ENV === 'production' ? 'not_configured' : 'authorized';
  }
  const url = new URL(req.url);
  const fromQuery = url.searchParams.get('token');
  const fromHeader = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  return fromQuery === expected || fromHeader === expected ? 'authorized' : 'unauthorized';
}

function line(name: string, value: number, labels?: Record<string, string>): string {
  const label =
    labels && Object.keys(labels).length
      ? `{${Object.entries(labels)
          .map(([k, v]) => `${k}="${String(v).replace(/"/g, '')}"`)
          .join(',')}}`
      : '';
  return `${name}${label} ${Number.isFinite(value) ? value : 0}`;
}

async function getWorkerQueueStatus() {
  const rows = await listStandaloneSyncJobs();
  const counts: Record<string, number> = {};
  for (const row of rows) counts[row.status] = (counts[row.status] ?? 0) + 1;
  const jobs = rows.map((row) => ({
    ...row,
    durationMs:
      row.startedAt && row.finishedAt
        ? new Date(row.finishedAt).getTime() - new Date(row.startedAt).getTime()
        : undefined,
  }));
  return { counts, jobs };
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const auth = metricsAuthStatus(req);

  if (auth === 'not_configured') {
    return NextResponse.json({ error: 'metrics_token_not_configured' }, { status: 503 });
  }

  if (auth !== 'authorized') {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const [status, holoo, operational] = await Promise.all([
    getWorkerQueueStatus(),
    getHolooAutoSyncHealth(),
    getOperationalMetrics(24),
  ]);
  const lines: string[] = [];

  // Queue depth by status.
  lines.push('# HELP sync_jobs Sync jobs by status');
  lines.push('# TYPE sync_jobs gauge');
  for (const s of [
    'queued',
    'running',
    'succeeded',
    'partial',
    'pending_reconciliation',
    'failed',
  ]) {
    lines.push(line('sync_jobs', Number(status.counts[s] ?? 0), { status: s }));
  }
  lines.push(
    line(
      'sync_queue_waiting',
      Number(status.counts.queued ?? 0) + Number(status.counts.running ?? 0),
    ),
  );

  // Latest finished run per type → duration + push/reconcile outcome.
  const types = ['orders-from-services', 'stock-from-services', 'stock-to-services'] as const;
  lines.push('# HELP sync_last_duration_seconds Duration of the most recent run per type');
  lines.push('# TYPE sync_last_duration_seconds gauge');
  lines.push('# HELP sync_last_push Most recent back-sync push counts per type');
  lines.push('# TYPE sync_last_push gauge');

  for (const type of types) {
    const job = status.jobs.find((j) => j.type === type && typeof j.durationMs === 'number');
    if (!job) continue;
    lines.push(line('sync_last_duration_seconds', (job.durationMs ?? 0) / 1000, { type }));

    const result = job.result as
      | {
          pushed?: { attempted?: number; succeeded?: number; failed?: number };
          reconciled?: { attempted?: number; succeeded?: number; failed?: number };
        }
      | null
      | undefined;
    if (result?.pushed) {
      lines.push(
        line('sync_last_push', Number(result.pushed.succeeded ?? 0), { type, result: 'succeeded' }),
      );
      lines.push(
        line('sync_last_push', Number(result.pushed.failed ?? 0), { type, result: 'failed' }),
      );
    }
    if (result?.reconciled) {
      lines.push(
        line('sync_last_reconcile', Number(result.reconciled.succeeded ?? 0), {
          type,
          result: 'succeeded',
        }),
      );
      lines.push(
        line('sync_last_reconcile', Number(result.reconciled.failed ?? 0), {
          type,
          result: 'failed',
        }),
      );
    }
  }

  lines.push('# HELP holoo_auto_sync_pending Recent documents still missing Holoo sync markers');
  lines.push('# TYPE holoo_auto_sync_pending gauge');
  for (const [kind, value] of Object.entries(holoo.pending)) {
    lines.push(line('holoo_auto_sync_pending', Number(value), { kind }));
  }
  lines.push('# HELP holoo_auto_sync_deferred Recent documents deferred by Holoo retry policy');
  lines.push('# TYPE holoo_auto_sync_deferred gauge');
  for (const [kind, value] of Object.entries(holoo.deferred)) {
    lines.push(line('holoo_auto_sync_deferred', Number(value), { kind }));
  }
  lines.push(line('holoo_auto_sync_enabled', holoo.enabled ? 1 : 0));
  lines.push(line('holoo_auto_sync_running', holoo.running ? 1 : 0));
  lines.push(line('holoo_auto_sync_scan_window', holoo.scanWindow));
  lines.push(line('holoo_auto_sync_batch_size', holoo.batchSize));
  if (holoo.lastRunAt) {
    lines.push(line('holoo_auto_sync_last_run_timestamp', Math.floor(holoo.lastRunAt / 1000)));
  }

  // Oversell is read from the inventory ledger, not from alert logs: an alert
  // can be deduped or fail to send, but a shortfall row is written in the same
  // transaction that applied the sale.
  lines.push('# HELP inventory_oversell_events Ledger rows with a shortfall in the window');
  lines.push('# TYPE inventory_oversell_events gauge');
  lines.push(line('inventory_oversell_events', operational.oversellEvents));
  lines.push('# HELP inventory_oversell_units Units sold without stock behind them');
  lines.push('# TYPE inventory_oversell_units gauge');
  lines.push(line('inventory_oversell_units', operational.oversellUnits));

  lines.push('# HELP inventory_shortfall_units Shortfall units per marketplace channel');
  lines.push('# TYPE inventory_shortfall_units gauge');
  for (const row of operational.shortfallByChannel) {
    lines.push(line('inventory_shortfall_units', row.units, { channel: row.channel }));
    lines.push(line('inventory_shortfall_events', row.events, { channel: row.channel }));
  }

  lines.push('# HELP sync_duration_seconds_avg Average successful run duration per type');
  lines.push('# TYPE sync_duration_seconds_avg gauge');
  for (const row of operational.syncDurations) {
    lines.push(line('sync_duration_seconds_avg', row.averageSeconds, { type: row.type }));
    lines.push(line('sync_duration_seconds_max', row.maxSeconds, { type: row.type }));
    lines.push(line('sync_runs_total', row.runs, { type: row.type }));
  }

  lines.push('# HELP bale_alerts Admin alert deliveries by status in the window');
  lines.push('# TYPE bale_alerts gauge');
  for (const row of operational.alertDelivery) {
    lines.push(line('bale_alerts', row.count, { status: row.status }));
  }
  lines.push(line('operational_window_hours', operational.windowHours));

  return new NextResponse(lines.join('\n') + '\n', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' },
  });
}
