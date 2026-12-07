import { createHash, randomBytes } from 'node:crypto';
import { connectMongoose } from '@/lib/mongoose';
import AiMarketplaceAgentApprovalModel from '@/models/ai/AiMarketplaceAgentApproval';

export type MarketplaceAgentApprovalAction =
  | 'product_creation.submit'
  | 'transfer.submit'
  | 'operation.reconcile';

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalize(item)]),
    );
  }
  return value;
}

export function marketplaceAgentTargetHash(input: {
  draftId: string;
  action: MarketplaceAgentApprovalAction;
  destinations?: unknown;
}): string {
  return createHash('sha256')
    .update(JSON.stringify(canonicalize(input)))
    .digest('hex');
}

export async function createMarketplaceAgentApproval(input: {
  actorId: string;
  draftId: string;
  action: MarketplaceAgentApprovalAction;
  destinations?: unknown;
  ttlMs?: number;
}) {
  await connectMongoose();
  const targetHash = marketplaceAgentTargetHash({
    draftId: input.draftId,
    action: input.action,
    destinations: input.destinations,
  });
  const approvalId = `maa_${randomBytes(18).toString('base64url')}`;
  const digest = createHash('sha256').update(`${approvalId}.${targetHash}`).digest('hex');
  const expiresAt = new Date(
    Date.now() + Math.min(Math.max(input.ttlMs ?? 5 * 60_000, 30_000), 15 * 60_000),
  );
  await AiMarketplaceAgentApprovalModel.create({
    approvalId,
    digest,
    actorId: input.actorId,
    draftId: input.draftId,
    action: input.action,
    targetHash,
    expiresAt,
  });
  return { approvalId, digest, expiresAt: expiresAt.toISOString() };
}

export async function consumeMarketplaceAgentApproval(input: {
  approvalId: string;
  digest: string;
  actorId?: string;
  draftId: string;
  action: MarketplaceAgentApprovalAction;
  destinations?: unknown;
}) {
  await connectMongoose();
  const targetHash = marketplaceAgentTargetHash({
    draftId: input.draftId,
    action: input.action,
    destinations: input.destinations,
  });
  const now = new Date();
  const query: Record<string, unknown> = {
    approvalId: input.approvalId,
    digest: input.digest,
    draftId: input.draftId,
    action: input.action,
    targetHash,
    usedAt: null,
    expiresAt: { $gt: now },
  };
  if (input.actorId) query.actorId = input.actorId;
  const approval = await AiMarketplaceAgentApprovalModel.findOneAndUpdate(
    query,
    { $set: { usedAt: now } },
    { new: true },
  ).lean();
  return approval;
}
