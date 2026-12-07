import { Types } from 'mongoose';

export type InventoryTimelineType = 'movement' | 'audit' | 'alert';

export type InventoryTimelineSeverity =
  | 'low'
  | 'medium'
  | 'high'
  | 'critical'
  | 'warning'
  | 'error'
  | 'info';

export type FactTone = 'default' | 'positive' | 'negative' | 'warning';

export type InventoryTimelineFact = {
  label: string;
  value: string;
  tone?: FactTone;
};

export type InventoryQuantityChange = {
  before: number;
  after: number;
  delta: number;
  shortfall?: number;
};

export type InventoryTimelineEvent = {
  id: string;
  at: string;
  type: InventoryTimelineType;
  severity: InventoryTimelineSeverity;
  title: string;
  source?: string;
  summary?: string;
  actor?: string;
  channel?: string;
  reason?: string;
  quantity?: InventoryQuantityChange;
  facts: InventoryTimelineFact[];
  /** Whatever did not fit the structured fields, for the technical expander. */
  raw?: Record<string, unknown>;
};

const CHANNEL_LABELS: Record<string, string> = {
  digikala: 'دیجی‌کالا',
  snapp: 'اسنپ‌شاپ',
  basalaam: 'باسلام',
  site: 'سایت',
  wms: 'انبار',
};

const OPERATION_LABELS: Record<string, string> = {
  deduct: 'کسر موجودی',
  restore: 'بازگرداندن موجودی',
};

const ACTION_LABELS: Record<string, string> = {
  create: 'ایجاد',
  update: 'ویرایش',
  delete: 'حذف',
  publish: 'انتشار',
  login: 'ورود',
  logout: 'خروج',
  other: 'عملیات',
};

export function channelLabel(value: unknown): string | undefined {
  const key = String(value ?? '').trim();
  if (!key) return undefined;
  return CHANNEL_LABELS[key] ?? key;
}

function numeric(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function formatNumber(value: number): string {
  return value.toLocaleString('fa-IR', { maximumFractionDigits: 3 });
}

function formatSigned(value: number): string {
  const formatted = formatNumber(Math.abs(value));
  if (value > 0) return `+${formatted}`;
  if (value < 0) return `−${formatted}`;
  return formatted;
}

function asDateString(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value || Date.now()));
  return Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString();
}

function cleanMetadata(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const entries = Object.entries(value as Record<string, unknown>).filter(
    ([, item]) => item !== undefined && item !== null && item !== '',
  );
  return entries.length ? Object.fromEntries(entries) : undefined;
}

/** Ledger rows carry one adjustment per variant; only this variant's row matters here. */
type MovementAdjustment = {
  variantId?: unknown;
  requestedDelta?: unknown;
  appliedDelta?: unknown;
  shortfall?: unknown;
  baseQuantityBefore?: unknown;
  baseQuantityAfter?: unknown;
};

type MovementDoc = {
  _id: unknown;
  createdAt?: unknown;
  channel?: unknown;
  operation?: unknown;
  operationKey?: unknown;
  vendorId?: unknown;
  externalOrderId?: unknown;
  externalOrderItemId?: unknown;
  targetInventoryState?: unknown;
  adjustments?: MovementAdjustment[];
  metadata?: unknown;
};

export function normalizeMovementEvent(
  movement: MovementDoc,
  variantId: string,
): InventoryTimelineEvent {
  const adjustment = (movement.adjustments ?? []).find(
    (item) => String(item.variantId ?? '') === variantId,
  );
  const before = numeric(adjustment?.baseQuantityBefore);
  const after = numeric(adjustment?.baseQuantityAfter);
  const applied = numeric(adjustment?.appliedDelta);
  const requested = numeric(adjustment?.requestedDelta);
  const shortfall = numeric(adjustment?.shortfall) ?? 0;
  const channel = channelLabel(movement.channel);
  const operation = String(movement.operation ?? '');

  const facts: InventoryTimelineFact[] = [];
  if (channel) facts.push({ label: 'کانال', value: channel });
  if (movement.externalOrderId) {
    facts.push({ label: 'سفارش', value: String(movement.externalOrderId) });
  }
  if (requested !== undefined && applied !== undefined && requested !== applied) {
    facts.push({
      label: 'درخواست/اعمال',
      value: `${formatSigned(requested)} / ${formatSigned(applied)}`,
      tone: 'warning',
    });
  }
  if (shortfall > 0) {
    facts.push({ label: 'کسری', value: formatNumber(shortfall), tone: 'negative' });
  }
  if (movement.targetInventoryState) {
    facts.push({ label: 'وضعیت هدف', value: String(movement.targetInventoryState) });
  }

  return {
    id: String(movement._id),
    at: asDateString(movement.createdAt),
    type: 'movement',
    severity: shortfall > 0 ? 'critical' : 'medium',
    title: `${OPERATION_LABELS[operation] ?? operation}${channel ? ` — ${channel}` : ''}`,
    source: 'ledger مارکت‌پلیس',
    summary: movement.externalOrderItemId
      ? `ردیف سفارش ${String(movement.externalOrderItemId)}`
      : undefined,
    channel,
    reason: movement.operationKey ? String(movement.operationKey) : undefined,
    quantity:
      before !== undefined && after !== undefined
        ? {
            before,
            after,
            delta: applied ?? after - before,
            shortfall: shortfall > 0 ? shortfall : undefined,
          }
        : undefined,
    facts,
    raw: cleanMetadata(movement.metadata),
  };
}

type AuditDoc = {
  _id: unknown;
  createdAt?: unknown;
  severity?: unknown;
  summary?: unknown;
  entity?: unknown;
  entityLabel?: unknown;
  action?: unknown;
  route?: unknown;
  actorName?: unknown;
  actorPhone?: unknown;
  suspicious?: unknown;
  changes?: { field?: unknown; before?: unknown; after?: unknown }[];
  metadata?: unknown;
};

/** Inventory-relevant audit fields, in the order an operator wants to read them. */
const QUANTITY_FIELDS = ['inventory.baseQuantity', 'baseQuantity', 'quantity', 'stock'];

export function normalizeAuditEvent(audit: AuditDoc): InventoryTimelineEvent {
  const changes = (audit.changes ?? []).filter((change) => change && change.field);
  const quantityChange = changes.find((change) =>
    QUANTITY_FIELDS.includes(String(change.field ?? '')),
  );
  const before = numeric(quantityChange?.before);
  const after = numeric(quantityChange?.after);
  const metadata = cleanMetadata(audit.metadata);
  const reason =
    typeof metadata?.reason === 'string'
      ? metadata.reason
      : typeof metadata?.stockChangeReason === 'string'
        ? metadata.stockChangeReason
        : undefined;
  const actor =
    [audit.actorName, audit.actorPhone].filter(Boolean).map(String).join(' · ') || undefined;

  const facts: InventoryTimelineFact[] = [];
  const action = String(audit.action ?? '');
  if (action) facts.push({ label: 'عملیات', value: ACTION_LABELS[action] ?? action });
  if (actor) facts.push({ label: 'کاربر', value: actor });
  if (reason) facts.push({ label: 'علت', value: reason, tone: 'warning' });
  for (const change of changes.slice(0, 4)) {
    if (change === quantityChange) continue;
    facts.push({
      label: String(change.field),
      value: `${stringifyChange(change.before)} → ${stringifyChange(change.after)}`,
    });
  }
  if (audit.suspicious === true) {
    facts.push({ label: 'نشانه', value: 'رفتار مشکوک', tone: 'negative' });
  }

  return {
    id: String(audit._id),
    at: asDateString(audit.createdAt),
    type: 'audit',
    severity: (audit.severity as InventoryTimelineSeverity) ?? 'medium',
    title: String(audit.summary || `${String(audit.entity ?? 'variant')}:${action}`),
    source: audit.route ? String(audit.route) : 'گزارش ممیزی',
    summary: audit.entityLabel ? String(audit.entityLabel) : undefined,
    actor,
    reason,
    quantity:
      before !== undefined && after !== undefined
        ? { before, after, delta: after - before }
        : undefined,
    facts,
    raw: metadata,
  };
}

function stringifyChange(value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value).slice(0, 80);
  return String(value);
}

type AlertDoc = {
  _id: unknown;
  createdAt?: unknown;
  level?: unknown;
  message?: unknown;
  source?: unknown;
  fingerprint?: unknown;
  metadata?: unknown;
};

/** Keys the inventory alerts consistently use for quantities. */
const ALERT_BEFORE_KEYS = ['previousQuantity', 'before', 'quantityBefore', 'baseQuantityBefore'];
const ALERT_AFTER_KEYS = ['nextQuantity', 'after', 'quantityAfter', 'baseQuantityAfter'];

function pickNumber(metadata: Record<string, unknown> | undefined, keys: string[]) {
  if (!metadata) return undefined;
  for (const key of keys) {
    const value = numeric(metadata[key]);
    if (value !== undefined) return value;
  }
  return undefined;
}

export function normalizeAlertEvent(alert: AlertDoc): InventoryTimelineEvent {
  const metadata = cleanMetadata(alert.metadata);
  const before = pickNumber(metadata, ALERT_BEFORE_KEYS);
  const after = pickNumber(metadata, ALERT_AFTER_KEYS);
  const channel = channelLabel(metadata?.channel ?? metadata?.service);
  const reason = typeof metadata?.reason === 'string' ? metadata.reason : undefined;

  const facts: InventoryTimelineFact[] = [];
  if (channel) facts.push({ label: 'کانال', value: channel });
  if (reason) facts.push({ label: 'علت', value: reason, tone: 'warning' });
  const shortfall = pickNumber(metadata, ['shortfall']);
  if (shortfall !== undefined && shortfall > 0) {
    facts.push({ label: 'کسری', value: formatNumber(shortfall), tone: 'negative' });
  }

  return {
    id: String(alert._id),
    at: asDateString(alert.createdAt),
    type: 'alert',
    severity: (alert.level as InventoryTimelineSeverity) ?? 'warning',
    title: String(alert.message ?? 'هشدار موجودی'),
    source: alert.source ? String(alert.source) : 'هشدارها',
    summary: alert.fingerprint ? String(alert.fingerprint) : undefined,
    channel,
    reason,
    quantity:
      before !== undefined && after !== undefined
        ? { before, after, delta: after - before, shortfall }
        : undefined,
    facts,
    raw: metadata,
  };
}

export function isValidVariantId(value: string): boolean {
  return Types.ObjectId.isValid(value);
}

export function sortTimelineDesc(events: InventoryTimelineEvent[]): InventoryTimelineEvent[] {
  return [...events].sort(
    (left, right) => new Date(right.at).getTime() - new Date(left.at).getTime(),
  );
}
