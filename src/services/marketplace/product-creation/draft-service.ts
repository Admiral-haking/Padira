import 'server-only';
import { connectMongoose } from '@/lib/mongoose';
import ProductCreationDraftModel from '@/models/marketplace/ProductCreationDraft';
import {
  normalizeProductCreationDraft,
  buildMarketplaceCapabilitySnapshot,
  canCreateMarketplaceProduct,
  getMarketplaceCapabilities,
  validateProductCreationDraft,
  type ProductCreationCategoryTheme,
  type ProductCreationDestination,
  type ProductCreationPlatform,
} from '@/domain/product-creation';
import { createMarketplaceProductCreationOperation } from './orchestration';
import type { ProductCreationDestination as OrchestrationDestination } from './orchestration-contract';
import { currentSiteKey } from '@/services/settings/siteScope';
import {
  digestProductContentProposal,
  type ProductContentApplyPatch,
  type ProductContentProposal,
} from '@/domain/product-content';

export type ProductCreationDraftScope = {
  actorId: string;
  siteKey: string;
  internal?: boolean;
};

export function buildProductCreationDraftFilter(id: string, scope: ProductCreationDraftScope) {
  return scope.internal
    ? { _id: id, siteKey: scope.siteKey }
    : { _id: id, createdBy: scope.actorId, siteKey: scope.siteKey };
}

const CONTENT_PATCH_KEYS = new Set([
  'title',
  'model',
  'description',
  'advantages',
  'disadvantages',
  'seoTitle',
  'seoDescription',
  'contentSections',
]);

function contentString(value: unknown, max: number) {
  return String(value ?? '')
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, max);
}

function contentStringArray(value: unknown) {
  return Array.isArray(value)
    ? value
        .map((item) => contentString(item, 500))
        .filter(Boolean)
        .slice(0, 80)
    : [];
}

function normalizeContentSections(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of ['usage', 'careInstructions', 'packageContents', 'warnings']) {
    if (key in source) result[key] = contentStringArray(source[key]);
  }
  if ('specifications' in source && Array.isArray(source.specifications)) {
    result.specifications = source.specifications
      .map((item) => {
        const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return {
          key: contentString(row.key, 80),
          label: contentString(row.label, 120),
          value: contentString(row.value, 500),
        };
      })
      .filter((item) => item.key && item.label && item.value)
      .slice(0, 40);
  }
  if ('imageAlt' in source && Array.isArray(source.imageAlt)) {
    result.imageAlt = source.imageAlt
      .map((item) => {
        const row = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
        return { imageRef: contentString(row.imageRef, 120), text: contentString(row.text, 240) };
      })
      .filter((item) => item.imageRef && item.text)
      .slice(0, 100);
  }
  return result;
}

export function normalizeProductContentApprovalPatch(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const source = value as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const key of CONTENT_PATCH_KEYS) {
    if (!(key in source)) continue;
    if (key === 'contentSections') {
      const sections = normalizeContentSections(source[key]);
      if (Object.keys(sections).length) patch[key] = sections;
    } else if (key === 'advantages' || key === 'disadvantages') {
      patch[key] = contentStringArray(source[key]);
    } else {
      patch[key] = contentString(source[key], key.startsWith('seo') ? 320 : 3000);
    }
  }
  return patch;
}

export function buildProductContentApprovalUpdate(input: {
  payload: Record<string, unknown>;
  patch: Partial<ProductContentApplyPatch> | Record<string, unknown>;
  actorId: string;
  proposalDigest: string;
  expectedVersion: number;
  now?: Date;
}) {
  const normalizedPatch = normalizeProductContentApprovalPatch(input.patch);
  const mergedPatch = { ...normalizedPatch };
  if (
    normalizedPatch.contentSections &&
    input.payload.contentSections &&
    typeof normalizedPatch.contentSections === 'object' &&
    typeof input.payload.contentSections === 'object'
  ) {
    mergedPatch.contentSections = {
      ...(input.payload.contentSections as Record<string, unknown>),
      ...(normalizedPatch.contentSections as Record<string, unknown>),
    };
  }
  const previousValues = Object.fromEntries(
    Object.keys(mergedPatch).map((key) => [key, input.payload[key]]),
  );
  const now = input.now ?? new Date();
  return {
    payload: { ...input.payload, ...mergedPatch },
    previousValues,
    approval: {
      proposalDigest: input.proposalDigest,
      actorId: input.actorId,
      approvedAt: now,
      draftVersion: input.expectedVersion,
      appliedFields: Object.keys(mergedPatch),
      previousValues,
    },
  };
}

export async function createProductCreationDraft(input: {
  payload: Record<string, unknown>;
  source?: string;
  createdBy?: string;
  categoryTheme?: ProductCreationCategoryTheme;
  siteKey?: string;
}) {
  await connectMongoose();
  const payload = normalizeProductCreationDraft(input.payload);
  const source = input.source ?? payload.source ?? 'manual';
  const platform = String(input.payload.platform ?? 'digikala') as ProductCreationPlatform;
  const issues = validateProductCreationDraft({
    ...payload,
    platform,
    categoryTheme: input.categoryTheme ?? 'no_color_no_size',
  });
  const draft = await ProductCreationDraftModel.create({
    source,
    sourceProductId: payload.sourceProductId ?? null,
    siteKey: input.siteKey ?? currentSiteKey(),
    payload: { ...payload, platform: input.payload.platform, categoryTheme: input.categoryTheme },
    schemaVersion: 2,
    capabilitySnapshots: [
      buildMarketplaceCapabilitySnapshot({
        platform,
        vendorId: payload.vendorId,
        source: 'configured',
      }),
    ],
    status: issues.length ? 'source_loaded' : 'locally_valid',
    validationIssues: issues,
    createdBy: input.createdBy ?? null,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });
  return { id: String(draft._id), draft: draft.toObject() };
}

export async function getProductCreationDraft(input: {
  id: string;
  actorId: string;
  siteKey: string;
  internal?: boolean;
}) {
  await connectMongoose();
  return ProductCreationDraftModel.findOne(buildProductCreationDraftFilter(input.id, input)).lean();
}

export async function validateProductCreationDraftById(input: {
  id: string;
  actorId: string;
  siteKey: string;
  internal?: boolean;
  platform?: ProductCreationPlatform;
  categoryTheme?: ProductCreationCategoryTheme;
  preview?: boolean;
}) {
  await connectMongoose();
  const draft = await ProductCreationDraftModel.findOne(
    buildProductCreationDraftFilter(input.id, input),
  );
  if (!draft) return null;
  const payload = (draft.payload ?? {}) as Record<string, unknown>;
  const issues = validateProductCreationDraft({
    ...payload,
    platform: input.platform ?? (String(payload.platform ?? 'digikala') as ProductCreationPlatform),
    categoryTheme:
      input.categoryTheme ??
      (String(payload.categoryTheme ?? 'no_color_no_size') as ProductCreationCategoryTheme),
  });
  draft.validationIssues = issues;
  draft.status = issues.length
    ? 'source_loaded'
    : input.preview
      ? 'preview_ready'
      : 'locally_valid';
  draft.version += 1;
  await draft.save();
  return { id: String(draft._id), valid: issues.length === 0, issues, draft: draft.toObject() };
}

export async function submitProductCreationDraftById(input: {
  id: string;
  actorId: string;
  siteKey: string;
  internal?: boolean;
  destinations: ProductCreationDestination[];
  platform?: ProductCreationPlatform;
  categoryTheme?: ProductCreationCategoryTheme;
}) {
  const validation = await validateProductCreationDraftById({
    id: input.id,
    actorId: input.actorId,
    siteKey: input.siteKey,
    internal: input.internal,
    platform: input.platform,
    categoryTheme: input.categoryTheme,
    preview: true,
  });
  if (!validation) return null;
  if (!validation.valid) return { accepted: false as const, validation };

  const draft = await getProductCreationDraft({
    id: input.id,
    actorId: input.actorId,
    siteKey: input.siteKey,
    internal: input.internal,
  });
  if (!draft) return null;
  const unsupported = input.destinations.filter(
    (destination) => !canCreateMarketplaceProduct(getMarketplaceCapabilities(destination.platform)),
  );
  if (unsupported.length) {
    return {
      accepted: false as const,
      validation: {
        id: input.id,
        valid: false,
        issues: unsupported.map((destination) => ({
          code: 'platform_unsupported',
          path: `destinations.${destination.platform}`,
          message:
            destination.platform === 'snapp'
              ? 'ساخت مستقیم محصول در اسنپ‌شاپ تا زمان ارائهٔ endpoint رسمی غیرفعال است؛ فقط اتصال SKU و به‌روزرسانی کالای موجود مجاز است.'
              : `ساخت محصول در ${destination.platform} در این مسیر پشتیبانی نمی‌شود.`,
        })),
      },
    };
  }
  const destinations = input.destinations as OrchestrationDestination[];
  const operation = await createMarketplaceProductCreationOperation({
    sourceProductId: String(draft.sourceProductId ?? input.id),
    payload: (draft.payload ?? {}) as Record<string, unknown>,
    destinations,
  });
  const draftStatus =
    operation.status === 'blocked'
      ? 'blocked'
      : operation.status === 'failed'
        ? 'failed'
        : operation.status === 'partial'
          ? 'partial'
          : operation.status === 'pending_reconciliation' || operation.status === 'timeout_unknown'
            ? 'pending_reconciliation'
            : 'submitting';
  await connectMongoose();
  await ProductCreationDraftModel.updateOne(buildProductCreationDraftFilter(input.id, input), {
    $set: {
      status: draftStatus,
      capabilitySnapshots: input.destinations.map((destination) =>
        buildMarketplaceCapabilitySnapshot({
          platform: destination.platform,
          vendorId: destination.vendorId,
          source: 'configured',
        }),
      ),
    },
    $inc: { version: 1 },
  });
  return { accepted: true as const, validation, operation };
}

export async function approveProductContent(input: {
  id: string;
  actorId: string;
  siteKey: string;
  proposalDigest: string;
  expectedVersion: number;
  patch: Partial<ProductContentApplyPatch> | Record<string, unknown>;
  proposal?: unknown;
}) {
  if (!/^[a-f0-9]{64}$/i.test(input.proposalDigest)) return { status: 'invalid' as const };
  if (input.proposal) {
    const digest = digestProductContentProposal(input.proposal as ProductContentProposal);
    if (digest !== input.proposalDigest) return { status: 'invalid' as const };
  }
  const normalizedPatch = normalizeProductContentApprovalPatch(input.patch);
  if (!Object.keys(normalizedPatch).length) return { status: 'invalid' as const };
  await connectMongoose();
  const scope = { id: input.id, actorId: input.actorId, siteKey: input.siteKey };
  const filter = buildProductCreationDraftFilter(input.id, scope);
  const current = await ProductCreationDraftModel.findOne(filter).lean();
  if (!current) return { status: 'not_found' as const };
  if (current.version !== input.expectedVersion) return { status: 'conflict' as const };
  const update = buildProductContentApprovalUpdate({
    payload: (current.payload ?? {}) as Record<string, unknown>,
    patch: normalizedPatch,
    actorId: input.actorId,
    proposalDigest: input.proposalDigest,
    expectedVersion: input.expectedVersion,
  });
  const updated = await ProductCreationDraftModel.findOneAndUpdate(
    { ...filter, version: input.expectedVersion },
    {
      $set: {
        payload: update.payload,
        contentApproval: update.approval,
        status: 'normalized',
      },
      $inc: { version: 1 },
    },
    { new: true },
  ).lean();
  if (!updated) return { status: 'conflict' as const };
  return { status: 'approved' as const, draft: updated };
}
