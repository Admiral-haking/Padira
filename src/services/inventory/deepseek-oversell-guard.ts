import MarketplaceInventoryMovementModel from '@/models/inventory/MarketplaceInventoryMovement';
import { AuditLogModel } from '@/models/observability/AuditLog';
import { ErrorLogModel } from '@/models/observability/ErrorLog';
import { InvoiceModel } from '@/models/orders/Invoice';
import { INVENTORY_QUANTITY_EPSILON } from '@/lib/inventory-state';
import { chatCompletionWithRetry, isAiCreditError } from '@/utils/ai-proxy';
import { logErrorLater } from '@/observability/error-log';
import type { InventoryRiskSweepRow } from './inventory-risk-sweep';

export type OversellGuardAction =
  | 'report_over_reserved'
  | 'report_available_above_formula'
  | 'none';

export type OversellGuardDecision = {
  variantId: string;
  action: OversellGuardAction;
  reason: string;
  expectedAvailable: number;
};

export type OversellGuardResult = {
  aiProvider: 'deepseek';
  aiUsed: boolean;
  aiReason?: string;
  attempted: number;
  changed: number;
  pushFailed: number;
  autoRemediation: 'disabled';
  decisions: OversellGuardDecision[];
  context: OversellGuardContext;
};

export type OversellGuardContext = {
  since: string;
  movements: number;
  adminAudits: number;
  inventoryAlerts: number;
  recentOrders: number;
  samples: Array<{
    type: 'movement' | 'admin_audit' | 'inventory_alert' | 'order';
    at?: string;
    variantId?: string;
    summary: string;
  }>;
};

function shouldUseAi(): boolean {
  return process.env.INVENTORY_RISK_DEEPSEEK_GUARD !== 'false';
}

function deterministicDecision(row: InventoryRiskSweepRow): OversellGuardDecision {
  const variantId = String(row.variantId);
  const expectedAvailable = Math.max(0, Number(row.expectedAvailable || 0));
  const quantity = Number(row.quantity || 0);
  const overReserved = Number(row.overReservedBy || 0);

  if (overReserved > INVENTORY_QUANTITY_EPSILON) {
    return {
      variantId,
      action: 'report_over_reserved',
      reason: 'over_reserved',
      expectedAvailable,
    };
  }

  if (quantity - expectedAvailable > INVENTORY_QUANTITY_EPSILON) {
    return {
      variantId,
      action: 'report_available_above_formula',
      reason: 'available_above_formula',
      expectedAvailable,
    };
  }

  return { variantId, action: 'none', reason: 'safe', expectedAvailable };
}

function parseAiReason(raw: string): string | undefined {
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!text) return undefined;
  return text.slice(0, 500);
}

function dateIso(value: unknown): string | undefined {
  const date = value instanceof Date ? value : value ? new Date(String(value)) : null;
  return date && Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

function clean(value: unknown, max = 180): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

async function loadOversellGuardContext(
  rows: InventoryRiskSweepRow[],
): Promise<OversellGuardContext> {
  const since = new Date(Date.now() - 72 * 60 * 60 * 1000);
  const variantIds = rows.map((row) => String(row.variantId));
  const barcodes = rows.map((row) => clean(row.barcode, 80)).filter(Boolean);
  const skus = rows.map((row) => clean(row.sku, 80)).filter(Boolean);

  const [movements, audits, alerts, orders] = await Promise.all([
    MarketplaceInventoryMovementModel.find({
      createdAt: { $gte: since },
      'adjustments.variantId': { $in: variantIds },
    })
      .sort({ createdAt: -1 })
      .limit(40)
      .select('createdAt source reason adjustments')
      .lean(),
    AuditLogModel.find({
      createdAt: { $gte: since },
      $or: [
        { entity: 'variant', entityId: { $in: variantIds } },
        { 'metadata.variantId': { $in: variantIds } },
        ...(barcodes.length ? [{ 'metadata.barcode': { $in: barcodes } }] : []),
        ...(skus.length ? [{ 'metadata.sku': { $in: skus } }] : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(40)
      .select('createdAt action entity entityId summary actorPhone route metadata')
      .lean(),
    ErrorLogModel.find({
      createdAt: { $gte: since },
      category: 'inventory',
      $or: [
        { 'metadata.variantId': { $in: variantIds } },
        { 'metadata.entityId': { $in: variantIds } },
        ...(barcodes.length ? [{ 'metadata.barcode': { $in: barcodes } }] : []),
        ...(skus.length ? [{ 'metadata.sku': { $in: skus } }] : []),
      ],
    })
      .sort({ createdAt: -1 })
      .limit(40)
      .select('createdAt level source message fingerprint metadata')
      .lean(),
    InvoiceModel.find({
      createdAt: { $gte: since },
      'lines.variantId': { $in: variantIds },
    })
      .sort({ createdAt: -1 })
      .limit(40)
      .select('createdAt number status lines')
      .lean(),
  ]);

  const samples: OversellGuardContext['samples'] = [
    ...movements.slice(0, 12).map((item: any) => ({
      type: 'movement' as const,
      at: dateIso(item.createdAt),
      summary: clean(
        `${item.source || 'movement'} ${item.reason || ''} ${JSON.stringify(item.adjustments ?? []).slice(0, 260)}`,
      ),
    })),
    ...audits.slice(0, 12).map((item: any) => ({
      type: 'admin_audit' as const,
      at: dateIso(item.createdAt),
      variantId: clean(item.entityId),
      summary: clean(
        `${item.action || 'audit'} ${item.entity || ''} ${item.summary || ''} ${item.route || ''}`,
      ),
    })),
    ...alerts.slice(0, 12).map((item: any) => ({
      type: 'inventory_alert' as const,
      at: dateIso(item.createdAt),
      summary: clean(`${item.level || 'alert'} ${item.source || ''} ${item.message || ''}`),
    })),
    ...orders.slice(0, 12).map((item: any) => ({
      type: 'order' as const,
      at: dateIso(item.createdAt),
      summary: clean(
        `${item.number || String(item._id)} ${item.status || ''} lines=${(item.lines ?? [])
          .filter((line: any) => variantIds.includes(String(line.variantId)))
          .map((line: any) => `${line.variantId}:${line.qty ?? line.requestedQty ?? 1}`)
          .join(',')}`,
      ),
    })),
  ].slice(0, 30);

  return {
    since: since.toISOString(),
    movements: movements.length,
    adminAudits: audits.length,
    inventoryAlerts: alerts.length,
    recentOrders: orders.length,
    samples,
  };
}

async function getDeepseekReason(
  rows: InventoryRiskSweepRow[],
  context: OversellGuardContext,
): Promise<string | undefined> {
  if (!shouldUseAi() || !process.env.DEEPSEEK_API_KEY) return undefined;

  try {
    const payload = rows.slice(0, 20).map((row) => ({
      title: row.title,
      sku: row.sku,
      barcode: row.barcode,
      quantity: row.quantity,
      baseQuantity: row.baseQuantity,
      reservedTotal: row.reservedTotal,
      expectedAvailable: row.expectedAvailable,
      overReservedBy: row.overReservedBy,
      riskScore: row.riskScore,
      frozen: row.frozen === true,
    }));
    const { data } = await chatCompletionWithRetry(
      {
        model: process.env.INVENTORY_RISK_DEEPSEEK_MODEL || 'deepseek-v4-flash',
        messages: [
          {
            role: 'system',
            content:
              'You are an ecommerce inventory risk controller. Return only one compact Persian paragraph explaining the oversell risk and the safest remediation priority. Do not invent stock values.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              rows: payload,
              logs: context,
              requiredPolicy:
                'Explain the risk and triage priority only. The scheduled scan is warning-only: never change quantity, freeze a variant, unfreeze a variant, or push stock to a marketplace. Never invent stock values.',
            }),
          },
        ],
        temperature: 0.1,
      },
      {
        provider: 'deepseek',
        retries: 1,
        retryDelay: 500,
        cacheTask: 'inventory-oversell-guard',
        cacheKey: JSON.stringify(payload),
        cacheTtlSeconds: 600,
        // The contract is a single short Persian paragraph; anything longer is
        // the model ignoring it, not useful detail.
        maxTokens: 500,
      },
    );
    return parseAiReason(String(data?.choices?.[0]?.message?.content ?? ''));
  } catch (error) {
    logErrorLater({
      level: isAiCreditError(error) ? 'warning' : 'info',
      category: 'inventory',
      source: 'inventory.deepseek-oversell-guard',
      message: 'deepseek_oversell_guard_unavailable',
      error,
    });
    return undefined;
  }
}

export async function applyDeepseekOversellGuard(
  rows: InventoryRiskSweepRow[],
): Promise<OversellGuardResult> {
  // This function keeps its historical name for callers and stored diagnostics,
  // but it is intentionally an analyzer now. A scheduled risk scan must never
  // mutate a product, freeze a variant, or push a marketplace update.
  // Legacy flags do not suppress analysis. Every variant remains visible in
  // the warning report until the one-time metadata cleanup is complete.
  const candidates = rows;
  const decisions = candidates.map(deterministicDecision).filter((item) => item.action !== 'none');
  const context = await loadOversellGuardContext(candidates);
  const aiReason = await getDeepseekReason(candidates, context);

  return {
    aiProvider: 'deepseek',
    aiUsed: Boolean(aiReason),
    aiReason,
    attempted: decisions.length,
    changed: 0,
    pushFailed: 0,
    autoRemediation: 'disabled',
    decisions,
    context,
  };
}
