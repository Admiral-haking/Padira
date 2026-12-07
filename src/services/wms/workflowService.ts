import { Types } from 'mongoose';
import { nanoid } from 'nanoid';
import { connectMongoose } from '@/lib/mongoose';
import WmsWorkflowModel, { type WmsWorkflowType } from '@/models/wms/WmsWorkflow';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import { applyMovement } from '@/services/wms/inventoryEngine';
import { transferStock } from '@/services/wms/wmsService';

export const WMS_WORKFLOW_TYPES: WmsWorkflowType[] = [
  'receiving',
  'quality-control',
  'put-away',
  'cross-dock',
  'transfer',
  'allocation',
  'wave',
  'picking',
  'packing',
  'shipping',
  'cycle-count',
  'blocked-stock',
  'master-data',
  'serial-lot-tracking',
  'labor',
  'slotting',
  'automation',
  'yard-dock',
  'value-added-service',
  'replenishment',
  'predictive-analytics',
  'multi-warehouse',
  'iot',
  'reporting',
  'voice-picking',
];

export type CreateWorkflowInput = {
  type: WmsWorkflowType;
  code?: string;
  status?: 'draft' | 'open' | 'planned' | 'in-progress' | 'blocked' | 'completed' | 'cancelled';
  priority?: number;
  warehouseCode?: string;
  ownerCode?: string;
  sourceRef?: string;
  assignedTo?: string;
  dockCode?: string;
  yardSlotCode?: string;
  scheduledAt?: string;
  dueAt?: string;
  notes?: string;
  lines?: Array<{
    productId?: string;
    variantId?: string;
    sku?: string;
    barcode?: string;
    quantity: number;
    fromBinCode?: string;
    toBinCode?: string;
    lotNo?: string;
    serialNo?: string;
    expiresAt?: string;
    reasonCode?: string;
    metadata?: unknown;
  }>;
  sensor?: {
    deviceId?: string;
    temperatureC?: number;
    humidityPercent?: number;
    batteryPercent?: number;
  };
  automation?: {
    provider?: string;
    equipmentId?: string;
    command?: string;
    response?: unknown;
  };
  voice?: {
    transcript?: string;
    intent?: string;
    confidence?: number;
  };
  metadata?: unknown;
  createdBy?: string;
};

export type WorkflowFilters = {
  type?: string;
  status?: string;
  warehouseCode?: string;
  q?: string;
  page?: number;
  limit?: number;
};

/** Convert optional string ids coming from API payloads into real ObjectIds when valid. */
function objectId(value?: string) {
  return value && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : undefined;
}

/** Clamp user-supplied priorities into the score range expected by the dashboard. */
function normalizePriority(value?: number) {
  if (!Number.isFinite(value)) return 50;
  return Math.min(Math.max(Math.floor(value ?? 50), 0), 100);
}

/** Generate a readable workflow code when the caller does not provide one. */
function normalizeCode(type: WmsWorkflowType, code?: string) {
  return code?.trim() || `${type.toUpperCase()}-${nanoid(10).toUpperCase()}`;
}

/** Create a workflow record with normalised defaults so later automation can rely on consistent shape. */
export async function createWorkflow(input: CreateWorkflowInput) {
  await connectMongoose();

  if (!WMS_WORKFLOW_TYPES.includes(input.type)) {
    throw new Error('نوع عملیات WMS معتبر نیست.');
  }

  const workflow = await WmsWorkflowModel.create({
    type: input.type,
    code: normalizeCode(input.type, input.code),
    status: input.status ?? 'open',
    priority: normalizePriority(input.priority),
    warehouseCode: input.warehouseCode?.trim() || 'MAIN',
    ownerCode: input.ownerCode?.trim() || 'OWN',
    sourceRef: input.sourceRef?.trim() || undefined,
    assignedTo: objectId(input.assignedTo),
    dockCode: input.dockCode?.trim() || undefined,
    yardSlotCode: input.yardSlotCode?.trim() || undefined,
    scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : undefined,
    dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
    notes: input.notes?.trim() || undefined,
    lines: (input.lines ?? []).map((line) => ({
      productId: objectId(line.productId),
      variantId: objectId(line.variantId),
      sku: line.sku?.trim() || undefined,
      barcode: line.barcode?.trim() || undefined,
      quantity: Math.max(Number(line.quantity) || 0, 0),
      fromBinCode: line.fromBinCode?.trim() || undefined,
      toBinCode: line.toBinCode?.trim() || undefined,
      lotNo: line.lotNo?.trim() || undefined,
      serialNo: line.serialNo?.trim() || undefined,
      expiresAt: line.expiresAt ? new Date(line.expiresAt) : undefined,
      reasonCode: line.reasonCode?.trim() || undefined,
      metadata: line.metadata,
    })),
    sensor: input.sensor,
    automation: input.automation,
    voice: input.voice,
    metadata: input.metadata,
    createdBy: objectId(input.createdBy),
  });

  return workflow.toJSON();
}

/** List workflows with lightweight dashboard filters and broad text search across operational fields. */
export async function listWorkflows(filters: WorkflowFilters = {}) {
  await connectMongoose();

  const page = Math.max(Math.floor(filters.page ?? 1), 1);
  const limit = Math.min(Math.max(Math.floor(filters.limit ?? 30), 1), 100);
  const query: Record<string, unknown> = {};

  if (filters.type && filters.type !== 'all') query.type = filters.type;
  if (filters.status && filters.status !== 'all') query.status = filters.status;
  if (filters.warehouseCode) query.warehouseCode = filters.warehouseCode;
  if (filters.q?.trim()) {
    const q = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { code: { $regex: q, $options: 'i' } },
      { sourceRef: { $regex: q, $options: 'i' } },
      { notes: { $regex: q, $options: 'i' } },
      { 'lines.sku': { $regex: q, $options: 'i' } },
      { 'lines.barcode': { $regex: q, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    WmsWorkflowModel.find(query)
      .sort({ priority: -1, dueAt: 1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec(),
    WmsWorkflowModel.countDocuments(query).exec(),
  ]);

  return { items, total, page, limit };
}

/** Workflow types that physically move stock when completed. */
const STOCK_EFFECT_TYPES: Record<string, 'inbound' | 'outbound' | 'transfer' | 'adjust'> = {
  receiving: 'inbound',
  'put-away': 'transfer',
  transfer: 'transfer',
  replenishment: 'transfer',
  picking: 'outbound',
  shipping: 'outbound',
  'cross-dock': 'transfer',
  'cycle-count': 'adjust',
};

async function executeWorkflowStockEffects(workflowId: string, actorId?: string) {
  const workflow = await WmsWorkflowModel.findById(workflowId).exec();
  if (!workflow) return;
  const effect = STOCK_EFFECT_TYPES[workflow.type];
  if (!effect) return;
  // Idempotency guard: never apply a workflow's movements twice.
  if ((workflow.metadata as any)?.stockApplied) return;

  for (const [lineIndex, line] of workflow.lines.entries()) {
    const quantity = Math.max(Number(line.quantity) || 0, 0);
    // A workflow line must identify inventory either by explicit barcode or by a variant reference.
    if (!quantity || (!line.barcode && !line.variantId)) continue;
    const common = {
      barcode: line.barcode ?? undefined,
      variantId: line.variantId ? String(line.variantId) : undefined,
      warehouseCode: workflow.warehouseCode,
      lotNo: line.lotNo ?? undefined,
      serialNo: line.serialNo ?? undefined,
      actorId,
      note: `workflow ${workflow.code}`,
      source: 'api' as const,
      context: 'workflow' as const,
      idempotencyKey: `wms-workflow:${String(workflow._id)}:${String(line._id ?? lineIndex)}:${effect}`,
    };
    if (effect === 'transfer' && line.fromBinCode && line.toBinCode && line.barcode) {
      // Bin-to-bin transfers are delegated to the inventory service so both legs
      // share the same validation and audit behaviour as manual stock moves.
      await transferStock({
        barcode: line.barcode,
        quantity,
        fromBinCode: line.fromBinCode,
        toBinCode: line.toBinCode,
        warehouseCode: workflow.warehouseCode,
        lotNo: line.lotNo ?? undefined,
        serialNo: line.serialNo ?? undefined,
        actorId,
        note: `workflow ${workflow.code}`,
        source: 'api',
        idempotencyKey: common.idempotencyKey,
      });
    } else if (effect === 'inbound') {
      await applyMovement({
        ...common,
        type: 'receipt',
        quantityDelta: quantity,
        binCode: line.toBinCode ?? undefined,
      });
    } else if (effect === 'outbound') {
      await applyMovement({
        ...common,
        type: 'shipment',
        quantityDelta: -quantity,
        binCode: line.fromBinCode ?? undefined,
      });
    } else if (effect === 'adjust') {
      // Cycle-count line.quantity is the counted (target) value at the bin; the
      // engine applies it as a delta, so callers should pass the delta in quantity.
      await applyMovement({
        ...common,
        type: 'adjustment',
        quantityDelta: quantity,
        binCode: line.toBinCode ?? line.fromBinCode ?? undefined,
      });
    }
    line.processedQuantity = quantity;
    line.status = 'done';
  }

  workflow.metadata = {
    ...(workflow.metadata as any),
    stockApplied: true,
    stockAppliedAt: new Date().toISOString(),
  };
  workflow.markModified('lines');
  workflow.markModified('metadata');
  await workflow.save();
}

/**
 * Move a workflow through its lifecycle and trigger inventory side-effects only
 * on the transition into `completed`.
 */
export async function transitionWorkflow(id: string, status: string, actorId?: string) {
  await connectMongoose();
  if (!Types.ObjectId.isValid(id)) throw new Error('شناسه عملیات معتبر نیست.');

  const now = new Date();
  const update: Record<string, unknown> = { status };
  if (status === 'in-progress') update.startedAt = now;
  if (status === 'completed') update.completedAt = now;

  if (status === 'completed') {
    const current = await WmsWorkflowModel.findById(id).lean().exec();
    if (!current) throw new Error('عملیات WMS پیدا نشد.');
    if (current.type === 'picking' || current.type === 'shipping') {
      throw new Error(
        'wms_order_bridge_required: تکمیل picking/shipping تا اتصال سفارش به رزرو WMS مسدود است.',
      );
    }
    if (current.type === 'cycle-count') {
      throw new Error(
        'wms_cycle_count_endpoint_required: شمارش دوره‌ای باید از مسیر تخصصی شمارش موجودی ثبت شود.',
      );
    }
    // Effects run first. A failure leaves the workflow non-completed; retries are
    // safe because each movement has a stable workflow/line/effect idempotency key.
    await executeWorkflowStockEffects(id, actorId);
  }

  const workflow = await WmsWorkflowModel.findByIdAndUpdate(id, update, { new: true }).exec();
  if (!workflow) throw new Error('عملیات WMS پیدا نشد.');
  return WmsWorkflowModel.findById(id).lean().exec();
}

/** Aggregate top-level counters for the WMS dashboard without loading full workflow payloads. */
export async function getWorkflowDashboard() {
  await connectMongoose();

  const [workflowStats, balanceStats] = await Promise.all([
    WmsWorkflowModel.aggregate([
      {
        $group: {
          _id: { type: '$type', status: '$status' },
          count: { $sum: 1 },
          avgPriority: { $avg: '$priority' },
        },
      },
      { $sort: { '_id.type': 1, '_id.status': 1 } },
    ]).exec(),
    WmsInventoryBalanceModel.aggregate([
      {
        $group: {
          _id: '$status',
          quantity: { $sum: '$quantity' },
          reservedQuantity: { $sum: '$reservedQuantity' },
          bins: { $addToSet: '$binCode' },
          variants: { $addToSet: '$variantId' },
        },
      },
      {
        $project: {
          status: '$_id',
          quantity: 1,
          reservedQuantity: 1,
          binCount: { $size: '$bins' },
          variantCount: { $size: '$variants' },
          _id: 0,
        },
      },
    ]).exec(),
  ]);

  const capabilities = WMS_WORKFLOW_TYPES.map((type) => ({
    type,
    enabled: true,
    open: workflowStats
      .filter((row) => row._id.type === type && row._id.status !== 'completed')
      .reduce((sum, row) => sum + row.count, 0),
    completed: workflowStats
      .filter((row) => row._id.type === type && row._id.status === 'completed')
      .reduce((sum, row) => sum + row.count, 0),
  }));

  return {
    capabilities,
    workflowStats,
    balanceStats,
    generatedAt: new Date().toISOString(),
  };
}
