'use client';

import { axiosRequest } from '@/utils/axios-request';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import {
  BulkProduct,
  RowStatus,
  ProgressRow,
  SourceVariant,
  TransferVariantResult,
} from './bulk-become-seller-dialog';
import { dgkColorName, dgkSalePriceRial, dgkSizeName, dgkSellableStock } from './variant-helpers';
import {
  getDigikalaVariantOutcome,
  isUncertainDigikalaTransferResult,
  resolveTransferTransportStatus,
} from '@/services/digikala/transfer-result';
import {
  normalizeDigikalaSellerCode,
  pickDigikalaSellerCode,
} from '@/services/digikala/supplier-code';
import {
  waitForDigikalaTransferOperation,
  type DigikalaTransferPollResult,
  type DigikalaTransferJobUpdate,
} from '@/services/digikala/transfer-client';
import {
  evaluateDigikalaTransferPreflight,
  type DigikalaTransferPreflightDecision,
} from '@/services/digikala/transfer-preflight';
import {
  applyBulkSizeGuideOverrides,
  bulkSizeGuideKey,
  mergeDigikalaEnrichedVariants,
} from '@/services/digikala/bulk-transfer-size-guide';
import { sourceSnapshotVariantsToTransferRows } from '@/services/digikala/transfer-source-rows';
import { normalizeDigikalaCreationRules } from '@/services/digikala/creation-contract';
import { mapDigikalaVariantThemeIds } from '@/services/digikala/transfer-planner';
import { getTransferRowStatus, getTransferVariantKey } from '@/services/digikala/transfer-ui-state';
import type { DigikalaPackageDimensionsInput } from '@/services/digikala/transfer-payload';

type BulkTransferTarget = {
  r?: Response;
  j?: any;
  jobId?: string;
  targetVendor: string;
  variants: SourceVariant[];
};

export function useBulkBecomeSellerDialogController({
  open,
  onClose,
  products,
  sourceVendorId,
}: {
  open: boolean;
  onClose: () => void;
  products: BulkProduct[];
  sourceVendorId: string;
}) {
  function sourceActive(value: SourceVariant): boolean {
    const raw = value.active ?? value.is_active ?? value.variant_active;
    if (typeof raw === 'boolean') return raw;
    if (typeof raw === 'number') return raw !== 0;
    if (typeof raw === 'string')
      return !['false', '0', 'inactive', 'disabled', 'off'].includes(raw.trim().toLowerCase());
    return true;
  }
  const [vendors, setVendors] = useState<string[]>([]);
  const [targetVendors, setTargetVendors] = useState<string[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [running, setRunning] = useState(false);
  const [rows, setRows] = useState<ProgressRow[]>([]);
  const [sourceSnapshots, setSourceSnapshots] = useState<Record<number, Record<string, unknown>>>(
    {},
  );
  const [doneCount, setDoneCount] = useState(0);
  const [destinationSnapshots, setDestinationSnapshots] = useState<
    Record<string, Record<string, any>>
  >({});
  const [previewing, setPreviewing] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [previewVariantCount, setPreviewVariantCount] = useState(0);
  const [previewBlockedCount, setPreviewBlockedCount] = useState(0);
  const [packageDimensionsByProduct, setPackageDimensionsByProduct] = useState<
    Record<number, DigikalaPackageDimensionsInput>
  >({});
  const [creationRulesByTarget, setCreationRulesByTarget] = useState<
    Record<string, Record<string, unknown>>
  >({});
  const [sizeGuideOverridesByTarget, setSizeGuideOverridesByTarget] = useState<
    Record<string, Record<string, Record<string, string>>>
  >({});
  const preflightFailures = useRef(new Map<string, string>());
  const preflightStates = useRef(new Map<string, DigikalaTransferPreflightDecision>());
  const enrichedVariantsByTarget = useRef(new Map<string, SourceVariant[]>());
  const previewGeneration = useRef(0);
  const refreshAiRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    setDestinationSnapshots({});
    setRows([]);
    setSourceSnapshots({});
    setDoneCount(0);
    setConfirm(false);
    setPreviewReady(false);
    setPreviewVariantCount(0);
    setPreviewBlockedCount(0);
    setPackageDimensionsByProduct({});
    setCreationRulesByTarget({});
    setSizeGuideOverridesByTarget({});
    preflightFailures.current.clear();
    preflightStates.current.clear();
    enrichedVariantsByTarget.current.clear();
    previewGeneration.current += 1;
    axiosRequest('/api/vendors?service=dgk', { credentials: 'include' })
      .then((r) => r.json())
      .then((j) => {
        const list: string[] = Array.isArray(j?.vendors) ? j.vendors : [];
        setVendors(list.filter((v) => v !== sourceVendorId));
      })
      .catch(() => setVendors([]));
  }, [open, sourceVendorId]);

  function patchRow(id: number, patch: Partial<ProgressRow>) {
    setRows((prev) => prev.map((r) => (r.product_id === id ? { ...r, ...patch } : r)));
  }

  function applyTransferProgress(
    productId: number,
    targetVendor: string,
    update: DigikalaTransferJobUpdate,
    fallbackTotal: number,
    jobId?: string,
  ) {
    const progress = update.progress;
    const completed = Number(progress?.completed ?? 0);
    const total = Number(progress?.total ?? fallbackTotal);
    const status = getTransferRowStatus(update.status);
    setRows((prev) =>
      prev.map((row) => {
        if (row.product_id !== productId) return row;
        return {
          ...row,
          status,
          message:
            status === 'running'
              ? `${targetVendor} — در حال اجرا · ${completed} از ${total}`
              : `${targetVendor} — در صف انتقال · ${completed} از ${total}`,
          variantResults: row.variantResults?.map((item) =>
            item.jobId === jobId
              ? {
                  ...item,
                  jobStatus: update.status,
                  progress: update.progress,
                  message:
                    status === 'pending'
                      ? `${targetVendor} — در صف انتقال`
                      : status === 'running'
                        ? `${targetVendor} — در حال اجرا · ${completed} از ${total}`
                        : `${targetVendor} — ${update.status}`,
                }
              : item,
          ),
        };
      }),
    );
  }

  function appendVariantResults(
    productId: number,
    additions: TransferVariantResult[],
    patch: Partial<Pick<ProgressRow, 'status' | 'message'>> = {},
  ) {
    setRows((prev) =>
      prev.map((row) =>
        row.product_id === productId
          ? {
              ...row,
              status: patch.status ?? 'running',
              ...(patch.message ? { message: patch.message } : {}),
              total: (row.variantResults?.length ?? 0) + additions.length,
              variantResults: [...(row.variantResults ?? []), ...additions],
            }
          : row,
      ),
    );
  }

  function updateTargetVendors(value: string[] | ((current: string[]) => string[])) {
    setDestinationSnapshots({});
    setPreviewReady(false);
    setPreviewVariantCount(0);
    setPreviewBlockedCount(0);
    preflightFailures.current.clear();
    preflightStates.current.clear();
    enrichedVariantsByTarget.current.clear();
    previewGeneration.current += 1;
    setRows([]);
    setSourceSnapshots({});
    setCreationRulesByTarget({});
    setSizeGuideOverridesByTarget({});
    setDoneCount(0);
    setTargetVendors(value);
  }

  const preflightKey = (productId: number, targetVendor: string) => `${productId}:${targetVendor}`;

  function variantsWithSizeGuideOverrides(
    productId: number,
    targetVendor: string,
    variants: SourceVariant[],
  ) {
    const key = bulkSizeGuideKey(productId, targetVendor);
    const rules = normalizeDigikalaCreationRules(creationRulesByTarget[key]);
    const sourceVariants =
      enrichedVariantsByTarget.current.get(bulkSizeGuideKey(productId, targetVendor)) ?? variants;
    const mapped = sourceVariants.map((variant) =>
      mapDigikalaVariantThemeIds(variant as unknown as Record<string, unknown>, rules),
    );
    return applyBulkSizeGuideOverrides(
      mapped,
      sizeGuideOverridesByTarget[key],
      rules.sizeGuide.fields,
    ) as unknown as SourceVariant[];
  }

  function finalVariantsForTarget(
    productId: number,
    targetVendor: string,
    sourceVariants: SourceVariant[],
  ): SourceVariant[] {
    const key = bulkSizeGuideKey(productId, targetVendor);
    const enriched = enrichedVariantsByTarget.current.get(key) ?? sourceVariants;
    return variantsWithSizeGuideOverrides(productId, targetVendor, enriched);
  }

  function setSizeGuideValue(
    productId: number,
    targetVendor: string,
    variantKey: string,
    fieldId: string,
    value: string,
  ) {
    const key = bulkSizeGuideKey(productId, targetVendor);
    setSizeGuideOverridesByTarget((current) => ({
      ...current,
      [key]: {
        ...current[key],
        [variantKey]: { ...current[key]?.[variantKey], [fieldId]: value },
      },
    }));
    setPreviewReady(false);
  }

  async function preflightTarget(
    targetVendor: string,
    productId: number,
    variants: SourceVariant[],
  ): Promise<DigikalaTransferPreflightDecision> {
    const generation = previewGeneration.current;
    const response = await axiosRequest('/api/digikala/become-seller', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetVendorId: targetVendor,
        product_id: productId,
        step: 'preview',
      }),
      timeoutMs: 120_000,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok)
      return {
        state: 'blocked',
        message: String(body?.error || `خطای ${response.status} در پیش‌بررسی مقصد`),
      };
    const previewData = body?.beSeller?.data ?? body?.beSeller;
    const evaluationBody = {
      ...body,
      ...(previewData && typeof previewData === 'object' ? previewData : {}),
      beSeller: previewData,
    };
    let decision = evaluateDigikalaTransferPreflight({
      body: evaluationBody,
      variants: variants as unknown as Array<Record<string, unknown>>,
    });
    const rules = decision.creationRules
      ? normalizeDigikalaCreationRules(decision.creationRules)
      : undefined;
    if (rules) {
      try {
        const enrichmentResponse = await axiosRequest('/api/digikala/transfer-enrichment', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sourceVendorId,
            targetVendorId: targetVendor,
            productId,
            rules: decision.creationRules,
            refreshAi: refreshAiRef.current,
          }),
          timeoutMs: 120_000,
        });
        const enrichment = await enrichmentResponse.json().catch(() => null);
        if (generation !== previewGeneration.current)
          return { state: 'blocked', message: 'پیش‌نمایش با تغییر مقصد منقضی شد.' };
        const enrichedVariants = Array.isArray(enrichment?.variants) ? enrichment.variants : null;
        if (!enrichmentResponse.ok && !enrichedVariants) {
          return {
            state: 'blocked',
            message: String(
              enrichment?.error || 'فیلدهای ناقص مبدأ و راهنمای مقصد قابل تکمیل نیستند.',
            ),
          };
        }
        if (enrichedVariants) {
          const mergedVariants = mergeDigikalaEnrichedVariants(variants, enrichedVariants);
          if (enrichment?.snapshot && typeof enrichment.snapshot === 'object') {
            const enrichedSnapshot = {
              ...enrichment.snapshot,
              variants:
                mergedVariants.length > 0
                  ? mergedVariants
                  : (enrichment.snapshot as Record<string, any>).variants,
            };
            const enrichedProduct =
              enrichment.snapshot.product && typeof enrichment.snapshot.product === 'object'
                ? enrichment.snapshot.product
                : {};
            const enrichedDimensions =
              enrichedProduct.packageDimensions &&
              typeof enrichedProduct.packageDimensions === 'object'
                ? enrichedProduct.packageDimensions
                : undefined;
            if (enrichedDimensions) {
              setPackageDimensionsByProduct((current) => ({
                ...current,
                [productId]: {
                  ...current[productId],
                  ...Object.fromEntries(
                    ['weight', 'width', 'length', 'height'].map((key) => [
                      key,
                      String(
                        (enrichedDimensions as Record<string, unknown>)[key] ??
                          current[productId]?.[key as keyof DigikalaPackageDimensionsInput] ??
                          '',
                      ),
                    ]),
                  ),
                },
              }));
            }
            setDestinationSnapshots((current) => ({
              ...current,
              [bulkSizeGuideKey(productId, targetVendor)]: enrichedSnapshot,
            }));
          } else {
            setDestinationSnapshots((current) => ({
              ...current,
              [bulkSizeGuideKey(productId, targetVendor)]: {
                ...(current[productId] ?? {}),
                variants: mergedVariants,
              },
            }));
          }
          enrichedVariantsByTarget.current.set(
            bulkSizeGuideKey(productId, targetVendor),
            mergedVariants as SourceVariant[],
          );
          const enrichedDecision = evaluateDigikalaTransferPreflight({
            body: evaluationBody,
            variants: mergedVariants as unknown as Array<Record<string, unknown>>,
          });
          decision = enrichedDecision;
        }
      } catch {
        return {
          state: 'blocked',
          message: 'تکمیل خودکار فیلدهای ناقص در دسترس نیست؛ انتقال متوقف شد.',
        };
      }
      const enrichedVariantsForTarget =
        enrichedVariantsByTarget.current.get(bulkSizeGuideKey(productId, targetVendor)) ?? variants;
      const mappedEnrichedVariants = enrichedVariantsForTarget.map((variant) =>
        mapDigikalaVariantThemeIds(variant as unknown as Record<string, unknown>, rules),
      );
      enrichedVariantsByTarget.current.set(
        bulkSizeGuideKey(productId, targetVendor),
        mappedEnrichedVariants as unknown as SourceVariant[],
      );
      decision = evaluateDigikalaTransferPreflight({
        body: evaluationBody,
        variants: mappedEnrichedVariants as unknown as Array<Record<string, unknown>>,
      });
    }
    if (generation !== previewGeneration.current) {
      return { state: 'blocked', message: 'پیش‌نمایش با تغییر مقصد منقضی شد.' };
    }
    if (decision.creationRules) {
      setCreationRulesByTarget((current) => ({
        ...current,
        [bulkSizeGuideKey(productId, targetVendor)]: decision.creationRules!,
      }));
    }
    return decision;
  }

  async function prepareTarget(targetVendor: string, productId: number) {
    const response = await axiosRequest('/api/digikala/become-seller', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetVendorId: targetVendor,
        product_id: productId,
        step: 'prepare',
      }),
      timeoutMs: 60_000,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok)
      return {
        state: 'blocked',
        message: String(body?.error || `خطای ${response.status} در آماده‌سازی مقصد`),
      } as DigikalaTransferPreflightDecision;
    const decision = evaluateDigikalaTransferPreflight({
      body: { ...body, creationRulesDeferred: false },
      variants: [],
    });
    if (decision.creationRules) {
      setCreationRulesByTarget((current) => ({
        ...current,
        [bulkSizeGuideKey(productId, targetVendor)]: decision.creationRules!,
      }));
    }
    return decision;
  }

  function errorCode(value: unknown, status?: number) {
    const text = String(value || '').toLowerCase();
    if (
      status === 408 ||
      status === 504 ||
      text.includes('timeout') ||
      text.includes('timed out') ||
      text.includes('request aborted') ||
      text.includes('aborted') ||
      text.includes('وقت مجاز')
    )
      return 'TIMEOUT';
    if (status === 401 || text.includes('احراز') || text.includes('unauthorized')) return 'AUTH';
    if (status === 429 || text.includes('rate')) return 'RATE_LIMIT';
    if (status && status >= 500) return 'UPSTREAM_5XX';
    if (text.includes('از قبل') || text.includes('already')) return 'ALREADY_EXISTS';
    if (
      text.includes('رنگ') ||
      text.includes('سایز') ||
      text.includes('variant') ||
      text.includes('تنوع معتبر') ||
      text.includes('یکتا') ||
      text.includes('فقط موجودی صفر مجاز')
    )
      return 'VARIANT_DATA';
    if (text.includes('ارتباط') || text.includes('network') || text.includes('fetch'))
      return 'NETWORK';
    return 'TRANSFER_FAILED';
  }

  async function submitToTarget(
    targetVendor: string,
    productId: number,
    variants: SourceVariant[],
    onUpdate?: (update: DigikalaTransferJobUpdate) => void,
    options: {
      waitForCompletion?: boolean;
      retryOf?: string;
      packageDimensions?: DigikalaPackageDimensionsInput;
    } = {},
  ) {
    const payload = {
      targetVendorId: targetVendor,
      product_id: productId,
      step: 'submit',
      variants,
    };
    const retryKeys = variants.map((variant, index) =>
      String(variant.supplier_code ?? variant.product_variant_id ?? `variant-${index + 1}`),
    );
    const queuedResponse = await axiosRequest(
      options.retryOf
        ? `/api/digikala/transfer-operations/${encodeURIComponent(options.retryOf)}`
        : '/api/digikala/transfer-operations',
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          options.retryOf
            ? { action: 'retry', variantKeys: retryKeys }
            : { ...payload, sourceVendorId, packageDimensions: options.packageDimensions },
        ),
        // Queue creation is local and idempotent, but the control API can be
        // briefly busy while several chunks are being claimed. Do not turn a
        // slow enqueue response into a false marketplace failure.
        // Admission may refresh the source snapshot and destination rules
        // before returning the durable operation id. Keep the request alive
        // long enough to receive that id instead of turning slow provider
        // reads into a false TIMEOUT result.
        timeoutMs: 120_000,
      },
    );
    const queuedBody = await queuedResponse.json().catch(() => null);
    if (!queuedResponse.ok || !queuedBody?.operation?.operationId)
      return { r: queuedResponse, j: queuedBody };
    const jobId = String(queuedBody.operation.operationId);
    if (options.waitForCompletion === false) return { r: queuedResponse, jobId, j: queuedBody };
    return watchTransferJob(jobId, onUpdate);
  }

  async function watchTransferJob(
    jobId: string,
    onUpdate?: (update: DigikalaTransferJobUpdate) => void,
  ) {
    const operation = await waitForDigikalaTransferOperation(jobId, {
      onUpdate: (update) =>
        onUpdate?.({
          jobId,
          status: update.status,
          progress: update.progress,
          result: { variantResults: update.variantResults },
        }),
    });
    const result = { variantResults: operation.variantResults };
    // A durable job reaching a terminal state is not the same as every
    // destination variant being verified. Keep partial results available for
    // row mapping, but preserve reconciliation state when polling expires.
    const pendingConfirmation = operation.status === 'pending_reconciliation';
    const ok = operation.status !== 'failed' && operation.status !== 'cancelled';
    const detail = operation.status === 'failed' ? 'انتقال صف‌شده ناموفق بود' : '';
    return {
      r: new Response(JSON.stringify({ variantResults: result.variantResults ?? [] }), {
        status: ok ? 200 : 422,
      }),
      jobId,
      j: ok
        ? {
            variantResults: result.variantResults ?? [],
            operationId: jobId,
            status: operation.status,
            pendingConfirmation,
            safeToRetry: operation.safeToRetry,
            ...(pendingConfirmation ? { code: 'TIMEOUT' } : {}),
          }
        : {
            error: detail || 'انتقال صف‌شده ناموفق بود',
            operationId: jobId,
            code: operation.status,
            variantResults: result.variantResults ?? [],
            pendingConfirmation,
            safeToRetry: operation.safeToRetry,
          },
    };
  }

  /** Build the submit payload for one product from its live source variants. */
  async function variantsForProduct(
    productId: number,
    forceRefresh = false,
    expectedGeneration?: number,
  ) {
    const r = await axiosRequest(
      `/api/digikala/transfer-source-snapshot?sourceVendorId=${encodeURIComponent(sourceVendorId)}&productId=${encodeURIComponent(productId)}${forceRefresh ? '&refresh=1' : ''}`,
      { credentials: 'include' },
    );
    const j = await r.json().catch(() => null);
    if (!r.ok) {
      const detail =
        typeof j?.error === 'string'
          ? j.error
          : typeof j?.message === 'string'
            ? j.message
            : `خطای ${r.status} در خواندن واریانت‌های مبدأ`;
      const error = new Error(detail);
      (error as Error & { details?: unknown }).details = j;
      throw error;
    }
    if (expectedGeneration !== undefined && expectedGeneration !== previewGeneration.current) {
      return [] as SourceVariant[];
    }
    if (j?.snapshot && typeof j.snapshot === 'object') {
      setSourceSnapshots((current) => ({ ...current, [productId]: j.snapshot }));
      const sourceProduct =
        j.snapshot.product && typeof j.snapshot.product === 'object' ? j.snapshot.product : {};
      const dimensions =
        sourceProduct.packageDimensions && typeof sourceProduct.packageDimensions === 'object'
          ? sourceProduct.packageDimensions
          : {};
      setPackageDimensionsByProduct((current) => ({
        ...current,
        [productId]: {
          weight: String(
            current[productId]?.weight ?? sourceProduct.package_weight ?? dimensions.weight ?? '',
          ),
          width: String(
            current[productId]?.width ?? sourceProduct.package_width ?? dimensions.width ?? '',
          ),
          length: String(
            current[productId]?.length ?? sourceProduct.package_length ?? dimensions.length ?? '',
          ),
          height: String(
            current[productId]?.height ?? sourceProduct.package_height ?? dimensions.height ?? '',
          ),
        },
      }));
    }
    const items: SourceVariant[] =
      j?.snapshot && typeof j.snapshot === 'object'
        ? (sourceSnapshotVariantsToTransferRows(j.snapshot) as unknown as SourceVariant[])
        : Array.isArray(j?.data?.items)
          ? j.data.items
          : [];
    return items.map((it) => {
      const canonicalPrice = Number((it as SourceVariant & { price?: unknown }).price);
      const price =
        Number.isFinite(canonicalPrice) && canonicalPrice > 0
          ? Math.round(canonicalPrice)
          : Math.max(0, Math.round(dgkSalePriceRial(it) / 10)); // Rial → Toman
      const canonicalStock = Number((it as SourceVariant & { stock?: unknown }).stock);
      const stock = Number.isFinite(canonicalStock)
        ? Math.max(0, canonicalStock)
        : dgkSellableStock(it);
      const color = String(it.color ?? '').trim() || dgkColorName(it);
      const size = String(it.size ?? '').trim() || dgkSizeName(it);
      return {
        ...it,
        product_variant_id: Number(it.product_variant_id),
        price,
        stock,
        // The source platform seller code is the transfer identity. Keep the
        // local barcode separate: it is only used by the stock ceiling policy.
        supplier_code: pickDigikalaSellerCode(it),
        site_supplier_code: normalizeDigikalaSellerCode(it.site_supplier_code),
        color,
        size,
        color_id:
          (it.source_color_id ?? it.color_id)
            ? String(it.source_color_id ?? it.color_id)
            : undefined,
        size_id:
          (it.source_size_id ?? it.size_id) ? String(it.source_size_id ?? it.size_id) : undefined,
        source_color_id: it.source_color_id ?? it.color_id,
        source_size_id: it.source_size_id ?? it.size_id,
        warranty_id: it.warranty_id,
        shipping_type: typeof it.shipping_type === 'string' ? it.shipping_type : undefined,
        site: typeof it.site === 'string' ? it.site : undefined,
        lead_time: it.lead_time,
        is_active: it.is_active,
        sizes: it.sizes,
        size_guide: it.size_guide ?? it.sizeGuide ?? it.sizes,
        theme_values: it.theme_values,
        order_limit: Math.max(1, Number(it.order_limit ?? it.maximum_per_order) || 5),
        // Carry the source active/inactive state so it transfers as-is.
        active: sourceActive(it),
      };
    });
  }

  async function reconcileJob(jobId: string) {
    try {
      // Match the single-transfer durable-job polling budget. A short bulk-only
      // timeout falsely reports live worker jobs as failed.
      const polled = await waitForDigikalaTransferOperation(jobId);
      const remoteRows = polled.variantResults as Array<Record<string, any>>;
      setRows((current) =>
        current.map((row) => ({
          ...row,
          variantResults: row.variantResults?.map((item) => {
            if (item.jobId !== jobId) return item;
            const key = String(item.supplier_code ?? item.product_variant_id ?? '').trim();
            const remote = remoteRows.find(
              (candidate) =>
                String(candidate.supplier_code ?? candidate.product_variant_id ?? '').trim() ===
                key,
            );
            if (!remote) return item;
            const verified = remote.readback?.verified === true;
            return {
              ...item,
              ok: verified,
              outcome: getDigikalaVariantOutcome(remote),
              created: remote.created,
              operationId: remote.operationId ?? item.operationId,
              attempts: Number(remote.attempts ?? item.attempts) || undefined,
              readback: remote.readback,
              code: verified
                ? undefined
                : errorCode(remote.error, Number(remote.status) || undefined),
              status: Number(remote.status) || undefined,
              message: verified
                ? remote.created === 'already_exists'
                  ? 'از قبل در پنل مقصد وجود داشت؛ تأیید شد'
                  : 'در مقصد ثبت و تأیید شد'
                : String(remote.error || remote.created || 'تأیید مقصد هنوز انجام نشد'),
              raw: remote.raw,
            };
          }),
        })),
      );
      toast[polled.status === 'succeeded' ? 'success' : 'warning'](
        polled.status === 'succeeded'
          ? 'نتیجه انتقال با read-back تأیید شد'
          : 'نتیجه هنوز قطعی نیست؛ بعداً دوباره بررسی کنید',
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'بررسی مجدد انتقال ناموفق بود');
    }
  }

  async function previewTransfer(refreshAi = false) {
    if (previewing || running || retrying) return;
    refreshAiRef.current = refreshAi;
    if (!targetVendors.length) {
      toast.error('پنل مقصد را انتخاب کنید');
      return;
    }
    const generation = ++previewGeneration.current;
    const selectedTargets = [...targetVendors];
    setPreviewing(true);
    try {
      const counts = Array<number>(products.length).fill(0);
      const failures = new Map<string, string>();
      let nextProduct = 0;
      await Promise.all(
        Array.from({ length: Math.min(2, products.length) }, async () => {
          while (nextProduct < products.length) {
            const index = nextProduct;
            nextProduct += 1;
            const product = products[index];
            const variants = await variantsForProduct(product.product_id, true, generation);
            counts[index] = variants.length;
            if (generation !== previewGeneration.current) return;
            for (const targetVendor of selectedTargets) {
              const preparedVariants = variantsWithSizeGuideOverrides(
                product.product_id,
                targetVendor,
                variants,
              );
              const decision = await preflightTarget(
                targetVendor,
                product.product_id,
                preparedVariants,
              );
              if (generation !== previewGeneration.current) return;
              const key = preflightKey(product.product_id, targetVendor);
              preflightStates.current.set(key, decision);
              if (decision.state === 'blocked')
                failures.set(key, decision.message || 'مقصد مسدود شد');
            }
          }
        }),
      );
      if (generation !== previewGeneration.current) return;
      const total = counts.reduce((sum, count) => sum + count, 0) * selectedTargets.length;
      const blocked = failures.size;
      preflightFailures.current = failures;
      setPreviewVariantCount(total);
      setPreviewBlockedCount(blocked);
      setPreviewReady(blocked < products.length * selectedTargets.length);
      if (blocked)
        toast.warning(`${blocked} ترکیب محصول–پنل به‌دلیل فیلد اجباری یا محدودیت مقصد مسدود شد`);
      else
        toast.success('پیش‌نمایش واقعی انتقال آماده شد؛ هنوز تغییری در دیجی‌کالا انجام نشده است');
    } catch (error) {
      if (generation !== previewGeneration.current) return;
      setPreviewReady(false);
      setPreviewBlockedCount(0);
      preflightFailures.current.clear();
      toast.error(error instanceof Error ? error.message : 'پیش‌نمایش انتقال ناموفق بود');
    } finally {
      if (generation === previewGeneration.current) setPreviewing(false);
    }
  }

  function resultKey(productId: number, item: TransferVariantResult) {
    return getTransferVariantKey({
      productId,
      targetVendor: item.targetVendor,
      product_variant_id: item.product_variant_id,
      supplier_code: item.supplier_code,
    });
  }

  const [retrySelection, setRetrySelection] = useState<string[]>([]);
  const [retryPreviewOpen, setRetryPreviewOpen] = useState(false);
  const [retrying, setRetrying] = useState(false);

  function toggleRetrySelection(productId: number, item: TransferVariantResult) {
    if (item.safeToRetry !== true) return;
    const key = resultKey(productId, item);
    setRetrySelection((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );
  }

  function selectedRetryItems() {
    const selected = new Set(retrySelection);
    return rows.flatMap((row) =>
      (row.variantResults ?? [])
        .filter(
          (item) =>
            selected.has(resultKey(row.product_id, item)) &&
            !item.ok &&
            item.safeToRetry === true &&
            Boolean(item.jobId),
        )
        .map((item) => ({ productId: row.product_id, title: row.title, item })),
    );
  }

  async function retrySelected() {
    if (retrying || running || previewing) return;
    const selected = selectedRetryItems();
    if (!selected.length) {
      setRetryPreviewOpen(false);
      return;
    }
    setRetrying(true);
    try {
      const groups = new Map<string, typeof selected>();
      selected.forEach((entry) => {
        const key = `${entry.productId}:${entry.item.targetVendor}:${entry.item.jobId ?? ''}`;
        const current = groups.get(key) ?? [];
        current.push(entry);
        groups.set(key, current);
      });
      for (const entries of groups.values()) {
        const first = entries[0];
        const source = await variantsForProduct(first.productId);
        const requested = entries.flatMap(({ item }) => {
          const variant = source.find(
            (candidate) =>
              String(candidate.supplier_code ?? '') === String(item.supplier_code ?? '') ||
              Number(candidate.product_variant_id) === Number(item.product_variant_id),
          );
          return variant ? [variant] : [];
        });
        if (!requested.length) continue;
        const preparedRequested = variantsWithSizeGuideOverrides(
          first.productId,
          first.item.targetVendor,
          requested,
        );
        const retryFailure = await preflightTarget(
          first.item.targetVendor,
          first.productId,
          preparedRequested,
        );
        if (retryFailure.state === 'blocked') {
          setRows((current) =>
            current.map((row) =>
              row.product_id !== first.productId
                ? row
                : {
                    ...row,
                    status: 'error',
                    message: retryFailure.message || 'پیش‌بررسی retry ناموفق بود',
                    variantResults: row.variantResults?.map((item) =>
                      entries.some(
                        (entry) =>
                          resultKey(row.product_id, entry.item) === resultKey(row.product_id, item),
                      )
                        ? {
                            ...item,
                            ok: false,
                            outcome: 'failed',
                            code: 'SIZE_GUIDE_PREFLIGHT_BLOCKED',
                            message: retryFailure.message || 'پیش‌بررسی retry ناموفق بود',
                          }
                        : item,
                    ),
                  },
            ),
          );
          continue;
        }
        const response = await submitToTarget(
          first.item.targetVendor,
          first.productId,
          preparedRequested,
          (update) =>
            applyTransferProgress(
              first.productId,
              first.item.targetVendor,
              update,
              requested.length,
            ),
          { retryOf: first.item.jobId },
        );
        const returned: Array<Record<string, any>> = Array.isArray(response.j?.variantResults)
          ? response.j.variantResults
          : [];
        const returnedByKey = new Map<string, Record<string, any>>(
          returned.map((item) => [
            String(item.supplier_code ?? item.product_variant_id ?? ''),
            item,
          ]),
        );
        setRows((current) =>
          current.map((row) => {
            if (row.product_id !== first.productId) return row;
            return {
              ...row,
              variantResults: row.variantResults?.map((item) => {
                if (
                  !entries.some(
                    (entry) =>
                      resultKey(row.product_id, entry.item) === resultKey(row.product_id, item),
                  )
                )
                  return item;
                const remote = returnedByKey.get(
                  String(item.supplier_code ?? item.product_variant_id ?? ''),
                );
                if (!remote) {
                  return {
                    ...item,
                    ok: false,
                    outcome: response.j?.pendingConfirmation ? 'pending_reconciliation' : 'failed',
                    message: response.j?.pendingConfirmation
                      ? 'نتیجهٔ retry هنوز از مقصد تأیید نشده است'
                      : 'نتیجهٔ retry برای این واریانت دریافت نشد',
                    operationId: response.j?.operationId ?? item.operationId,
                    jobId: response.jobId ?? item.jobId,
                  };
                }
                const verified = remote.readback?.verified === true;
                return {
                  ...item,
                  ok: verified,
                  outcome: getDigikalaVariantOutcome(remote),
                  created: String(remote.created ?? ''),
                  operationId: remote.operationId ?? response.j?.operationId ?? item.operationId,
                  jobId: response.jobId ?? item.jobId,
                  attempts: Number(remote.attempts) || item.attempts,
                  readback: remote.readback,
                  code: verified ? undefined : errorCode(remote.error, Number(remote.status)),
                  status: Number(remote.status) || undefined,
                  message: verified
                    ? 'در retry مقصد تأیید شد'
                    : String(remote.error ?? remote.created ?? 'retry تأیید نشد'),
                };
              }),
            };
          }),
        );
      }
      setRetrySelection([]);
      setRetryPreviewOpen(false);
      toast.success('retry انتخاب‌شده‌ها ارسال شد؛ نتیجه با read-back به‌روزرسانی می‌شود');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'retry انتقال ناموفق بود');
    } finally {
      setRetrying(false);
    }
  }

  async function run() {
    if (running || previewing || retrying) return;
    if (!targetVendors.length) {
      toast.error('پنل مقصد را انتخاب کنید');
      return;
    }
    if (!previewReady) {
      toast.error('ابتدا پیش‌نمایش واقعی انتقال را دریافت و تأیید کنید');
      return;
    }
    setRunning(true);
    const initial: ProgressRow[] = products.map((p) => ({
      product_id: p.product_id,
      title: p.title,
      status: 'pending',
    }));
    setRows(initial);
    setDoneCount(0);
    setRetrySelection([]);
    setRetryPreviewOpen(false);
    setPreviewReady(false);

    let completed = 0;
    let failedProducts = 0;
    const targetsByProduct = new Map<number, BulkTransferTarget[]>();
    const targetByJobId = new Map<string, BulkTransferTarget>();
    const enqueueConcurrency = 6;
    const enqueueWaiters: Array<() => void> = [];
    let activeEnqueues = 0;

    async function withEnqueueLimit<T>(task: () => Promise<T>): Promise<T> {
      if (activeEnqueues >= enqueueConcurrency) {
        await new Promise<void>((resolve) => enqueueWaiters.push(resolve));
      }
      activeEnqueues += 1;
      try {
        return await task();
      } finally {
        activeEnqueues -= 1;
        enqueueWaiters.shift()?.();
      }
    }

    const placeholderResults = (
      jobId: string | undefined,
      targetVendor: string,
      variants: SourceVariant[],
    ): TransferVariantResult[] =>
      variants.map((variant) => ({
        jobId,
        targetVendor,
        product_variant_id: variant.product_variant_id,
        supplier_code: variant.supplier_code,
        color: variant.color,
        size: variant.size,
        ok: false,
        jobStatus: 'queued',
        message: 'در صف انتقال',
      }));

    const mapTargetResult = (target: BulkTransferTarget): TransferVariantResult[] => {
      const { r, j, jobId, targetVendor, variants } = target;
      const vr: any[] = Array.isArray(j?.variantResults) ? j.variantResults : [];
      const uncertain = isUncertainDigikalaTransferResult({
        status: j?.status,
        pendingConfirmation: j?.pendingConfirmation,
        code: j?.code,
        error: j?.error,
        httpStatus: r?.status,
      });
      if (!r?.ok || !vr.length)
        return variants.map((variant) => ({
          jobId,
          operationId: j?.operationId,
          targetVendor,
          product_variant_id: variant.product_variant_id,
          supplier_code: variant.supplier_code,
          color: variant.color,
          size: variant.size,
          ok: false,
          safeToRetry: j?.safeToRetry === true,
          outcome:
            j?.code === 'TRANSFER_INPUT_REQUIRED' ||
            j?.code === 'SIZE_GUIDE_PREFLIGHT_BLOCKED' ||
            j?.code === 'DESTINATION_RULES_DEFERRED'
              ? 'blocked'
              : uncertain
                ? 'pending_reconciliation'
                : 'failed',
          status: Number(r?.status) >= 400 ? r?.status : undefined,
          code: j?.code || errorCode(j?.error, Number(r?.status) >= 400 ? r?.status : undefined),
          message: j?.error || j?.message || 'نتیجهٔ انتقال از مقصد دریافت نشد',
          raw: j,
        }));
      const sourceByKey = new Map(
        variants.map((variant) => [
          String(variant.supplier_code ?? variant.product_variant_id ?? '').trim(),
          variant,
        ]),
      );
      const returned = new Set(
        vr.map((x) => String(x?.supplier_code ?? x?.product_variant_id ?? '').trim()),
      );
      const mapped = vr.map((x) => {
        const source = sourceByKey.get(
          String(x?.supplier_code ?? x?.product_variant_id ?? '').trim(),
        );
        const verified = x.readback?.verified === true;
        return {
          jobId,
          operationId: x.operationId ?? j?.operationId,
          attempts: Number(x.attempts) || undefined,
          targetVendor,
          product_variant_id:
            Number(x.product_variant_id ?? source?.product_variant_id) || undefined,
          supplier_code: x.supplier_code ?? source?.supplier_code,
          color: x.color ?? source?.color,
          size: x.size ?? source?.size,
          status: Number(x.status) || undefined,
          code: x.error
            ? errorCode(x.error, Number(x.status) || undefined)
            : x.created === 'already_exists'
              ? 'ALREADY_EXISTS'
              : undefined,
          created: x.created,
          outcome: getDigikalaVariantOutcome(x),
          readback: x.readback,
          ok: verified,
          safeToRetry: !verified && x.safeToRetry === true,
          message: verified
            ? x.created === 'already_exists'
              ? 'از قبل در پنل مقصد وجود داشت؛ ارسال تکراری انجام نشد'
              : 'در مقصد ثبت و تأیید شد'
            : String(x.error || x.created || 'تأیید مقصد ناموفق بود'),
          raw: x.raw,
          requestDiagnostics: x.requestDiagnostics,
        } satisfies TransferVariantResult;
      });
      const missing = variants
        .filter((variant) => {
          const key = String(variant.supplier_code ?? variant.product_variant_id ?? '').trim();
          return !returned.has(key);
        })
        .map((variant) => ({
          jobId,
          operationId: j?.operationId,
          targetVendor,
          product_variant_id: variant.product_variant_id,
          supplier_code: variant.supplier_code,
          color: variant.color,
          size: variant.size,
          ok: false,
          safeToRetry: false,
          outcome: uncertain ? ('pending_reconciliation' as const) : ('failed' as const),
          code: uncertain ? 'PENDING_RECONCILIATION' : 'TRANSFER_RESULT_MISSING',
          message: uncertain
            ? 'نتیجهٔ این واریانت از مقصد دریافت نشد و نیازمند بررسی مجدد است'
            : 'پنل مقصد برای این واریانت نتیجه‌ای برنگرداند',
          raw: j,
        }));
      return [...mapped, ...missing];
    };

    const finalizeProduct = (product: BulkProduct, details: TransferVariantResult[]) => {
      const okCount = details.filter((x) => x.ok).length;
      const pending = details.some((x) => x.outcome === 'pending_reconciliation');
      const definitiveFailures = details.filter((x) => x.outcome === 'failed').length;
      const blocked = details.filter((x) => x.outcome === 'blocked').length;
      patchRow(product.product_id, {
        status:
          okCount === details.length && details.length > 0
            ? 'done'
            : definitiveFailures > 0
              ? okCount > 0
                ? 'partial'
                : 'error'
              : blocked === details.length
                ? 'needs_input'
                : pending
                  ? 'pending_reconciliation'
                  : okCount > 0
                    ? 'partial'
                    : 'error',
        created: okCount,
        total: details.length,
        message: `${okCount} از ${details.length} واریانت در مقصد تأیید شد`,
        variantResults: details,
      });
      if (okCount < details.length) failedProducts += 1;
      completed += 1;
      setDoneCount(completed);
    };

    const processProduct = async (p: BulkProduct) => {
      patchRow(p.product_id, { status: 'running', message: 'در حال ثبت عملیات انتقال' });
      let sourceVariants: SourceVariant[] = [];
      try {
        sourceVariants = await variantsForProduct(p.product_id);
        if (!sourceVariants.length) {
          patchRow(p.product_id, { status: 'skipped', message: 'واریانتی یافت نشد' });
          completed += 1;
          setDoneCount(completed);
          return;
        }
        await Promise.all(
          targetVendors.map(async (targetVendor) => {
            const key = preflightKey(p.product_id, targetVendor);
            const preparedVariants = finalVariantsForTarget(
              p.product_id,
              targetVendor,
              sourceVariants,
            );
            const decision = await preflightTarget(targetVendor, p.product_id, preparedVariants);
            preflightStates.current.set(key, decision);
            if (decision.state === 'blocked')
              preflightFailures.current.set(key, decision.message || 'مقصد مسدود شد');
            else preflightFailures.current.delete(key);
          }),
        );
        const allowedTargets = targetVendors.filter((targetVendor) => {
          const state = preflightStates.current.get(preflightKey(p.product_id, targetVendor));
          return state?.state !== 'blocked';
        });
        const blockedTargets = targetVendors.filter(
          (targetVendor) => !allowedTargets.includes(targetVendor),
        );
        if (!allowedTargets.length) {
          const blockedTargetResults: BulkTransferTarget[] = blockedTargets.map((targetVendor) => ({
            r: new Response(
              JSON.stringify({
                error: preflightFailures.current.get(preflightKey(p.product_id, targetVendor)),
              }),
              { status: 422 },
            ),
            j: {
              error:
                preflightFailures.current.get(preflightKey(p.product_id, targetVendor)) ||
                'همهٔ مقصدها در پیش‌بررسی مسدود شدند',
              code: 'TRANSFER_INPUT_REQUIRED',
            },
            targetVendor,
            variants: finalVariantsForTarget(p.product_id, targetVendor, sourceVariants),
          }));
          const blockedResults = blockedTargetResults.flatMap(mapTargetResult);
          patchRow(p.product_id, {
            status: 'needs_input',
            message: 'برای ادامه، اطلاعات اجباری انتقال را تکمیل کنید.',
            total: sourceVariants.length * blockedTargets.length,
            variantResults: blockedResults,
          });
          targetsByProduct.set(p.product_id, blockedTargetResults);
          completed += 1;
          setDoneCount(completed);
          return;
        }
        const blockedTargetResults: BulkTransferTarget[] = blockedTargets.map((targetVendor) => {
          const message =
            preflightFailures.current.get(preflightKey(p.product_id, targetVendor)) ||
            'مقصد در پیش‌بررسی مسدود شد';
          return {
            r: new Response(JSON.stringify({ error: message }), { status: 422 }),
            j: { error: message, code: 'SIZE_GUIDE_PREFLIGHT_BLOCKED' },
            targetVendor,
            variants: finalVariantsForTarget(p.product_id, targetVendor, sourceVariants),
          };
        });
        // One durable parent operation per product/destination. The server owns
        // internal chunking, so closing this dialog no longer loses the parent
        // identity and repeated clicks cannot enqueue duplicate chunks.
        const chunks = allowedTargets.map((targetVendor) => ({
          targetVendor,
          variants: finalVariantsForTarget(p.product_id, targetVendor, sourceVariants),
        }));
        const acceptedTargets = await Promise.all(
          chunks.map(async ({ targetVendor, variants }) => {
            try {
              const key = preflightKey(p.product_id, targetVendor);
              const currentDecision = preflightStates.current.get(key);
              if (currentDecision?.state === 'deferred') {
                const prepared = await prepareTarget(targetVendor, p.product_id);
                if (prepared.state === 'blocked') {
                  preflightFailures.current.set(
                    key,
                    prepared.message || 'آماده‌سازی مقصد ناموفق بود',
                  );
                  const target: BulkTransferTarget = {
                    r: new Response(JSON.stringify({ error: prepared.message }), { status: 422 }),
                    j: { error: prepared.message, code: 'DESTINATION_RULES_DEFERRED' },
                    targetVendor,
                    variants,
                  };
                  appendVariantResults(p.product_id, mapTargetResult(target), {
                    status: 'error',
                    message: prepared.message || 'آماده‌سازی مقصد ناموفق بود',
                  });
                  return target;
                }
                const rules = normalizeDigikalaCreationRules(prepared.creationRules);
                const preparedVariants = applyBulkSizeGuideOverrides(
                  variants as unknown as Array<Record<string, unknown>>,
                  sizeGuideOverridesByTarget[key],
                  rules.sizeGuide.fields,
                ) as unknown as SourceVariant[];
                const afterPrepare = evaluateDigikalaTransferPreflight({
                  body: { canSell: true, creationRules: prepared.creationRules },
                  variants: preparedVariants as unknown as Array<Record<string, unknown>>,
                });
                if (afterPrepare.state === 'blocked') {
                  const target: BulkTransferTarget = {
                    r: new Response(JSON.stringify({ error: afterPrepare.message }), {
                      status: 422,
                    }),
                    j: { error: afterPrepare.message, code: 'TRANSFER_INPUT_REQUIRED' },
                    targetVendor,
                    variants: preparedVariants,
                  };
                  appendVariantResults(p.product_id, mapTargetResult(target), {
                    status: 'error',
                    message: afterPrepare.message || 'اطلاعات اجباری پس از آماده‌سازی کامل نیست',
                  });
                  return target;
                }
                variants = preparedVariants as unknown as SourceVariant[];
              }
              const accepted = await withEnqueueLimit(() =>
                submitToTarget(targetVendor, p.product_id, variants, undefined, {
                  waitForCompletion: false,
                  packageDimensions: packageDimensionsByProduct[p.product_id],
                }),
              );
              const target: BulkTransferTarget = { ...accepted, targetVendor, variants };
              const placeholders = target.jobId
                ? placeholderResults(target.jobId, targetVendor, variants)
                : mapTargetResult(target);
              appendVariantResults(
                p.product_id,
                placeholders,
                target.jobId
                  ? { status: 'pending', message: `${targetVendor} — در صف انتقال` }
                  : { status: 'error', message: `${targetVendor} — پذیرش انتقال ناموفق بود` },
              );
              if (target.jobId) targetByJobId.set(target.jobId, target);
              return target;
            } catch (error) {
              const message = error instanceof Error ? error.message : 'خطای ارتباط با پنل مقصد';
              const target: BulkTransferTarget = {
                r: undefined,
                j: { error: message, code: errorCode(message) },
                targetVendor,
                variants,
              };
              appendVariantResults(p.product_id, mapTargetResult(target), {
                status: 'error',
                message,
              });
              return target;
            }
          }),
        );
        targetsByProduct.set(p.product_id, [...blockedTargetResults, ...acceptedTargets]);
      } catch (e) {
        const message = e instanceof Error ? e.message : 'خطا در ارتباط با سرور';
        failedProducts += 1;
        patchRow(p.product_id, {
          status: 'error',
          message,
          total: sourceVariants?.length || undefined,
          variantResults: (sourceVariants ?? []).flatMap((variant) =>
            targetVendors.map((targetVendor) => ({
              targetVendor,
              product_variant_id: variant.product_variant_id,
              supplier_code: variant.supplier_code,
              color: variant.color,
              size: variant.size,
              ok: false,
              code: errorCode(message),
              message,
              raw: (e as Error & { details?: unknown }).details,
            })),
          ),
        });
        completed += 1;
        setDoneCount(completed);
      }
    };

    let nextProduct = 0;
    await Promise.all(
      Array.from({ length: Math.min(enqueueConcurrency, products.length) }, async () => {
        while (nextProduct < products.length) {
          const index = nextProduct;
          nextProduct += 1;
          await processProduct(products[index]);
        }
      }),
    );

    const jobIds = Array.from(targetByJobId.keys());
    let polledJobs = new Map<string, DigikalaTransferPollResult>();
    try {
      const entries = await Promise.all(
        jobIds.map(async (operationId) => {
          const operation = await waitForDigikalaTransferOperation(operationId, {
            onUpdate: (update) => {
              const target = targetByJobId.get(operationId);
              if (!target) return;
              const product = products.find((item) =>
                targetsByProduct
                  .get(item.product_id)
                  ?.some((candidate) => candidate.jobId === operationId),
              );
              if (!product) return;
              applyTransferProgress(
                product.product_id,
                target.targetVendor,
                {
                  jobId: operationId,
                  status: update.status,
                  progress: update.progress,
                  result: { variantResults: update.variantResults },
                },
                target.variants.length,
                operationId,
              );
            },
          });
          return [
            operationId,
            {
              jobId: operationId,
              status: operation.status,
              pendingConfirmation: operation.status === 'pending_reconciliation',
              result: {
                variantResults: operation.variantResults,
                safeToRetry: operation.safeToRetry,
              },
            } satisfies DigikalaTransferPollResult,
          ] as const;
        }),
      );
      polledJobs = new Map(entries);
    } catch (error) {
      // A status API outage must not leave the dialog in an endless loading
      // state or turn an unobserved durable job into a false failure.
      const message = error instanceof Error ? error.message : 'وضعیت انتقال قابل دریافت نیست';
      for (const [productId, targets] of targetsByProduct) {
        const unresolved = targets.map((target) =>
          target.jobId
            ? {
                ...target,
                r: new Response(JSON.stringify({ variantResults: [] }), { status: 503 }),
                j: {
                  error: message,
                  code: 'STATUS_UNAVAILABLE',
                  status: 'pending_reconciliation',
                  pendingConfirmation: true,
                  variantResults: [],
                },
              }
            : target,
        );
        targetsByProduct.set(productId, unresolved);
        patchRow(productId, {
          status: 'pending_reconciliation',
          message: `وضعیت job دریافت نشد؛ نیازمند بررسی مجدد · ${message}`,
        });
      }
      toast.warning('انتقال‌ها ثبت شده‌اند، اما وضعیت برخی jobها فعلاً قابل دریافت نیست');
    }

    for (const product of products) {
      const targets = targetsByProduct.get(product.product_id);
      if (!targets) continue;
      const finished = targets.map((target) => {
        if (!target.jobId) return target;
        const polled = polledJobs.get(target.jobId);
        if (!polled) return target;
        const result = polled.result ?? {};
        const pendingConfirmation =
          polled.pendingConfirmation || polled.status === 'pending_reconciliation';
        const failed = polled.status === 'failed' || polled.status === 'cancelled';
        return {
          ...target,
          r: new Response(JSON.stringify({ variantResults: result.variantResults ?? [] }), {
            status: resolveTransferTransportStatus(polled.transportStatus, failed ? 422 : 200),
          }),
          j: {
            ...result,
            status: polled.status,
            pendingConfirmation,
            safeToRetry: result.safeToRetry === true,
            ...(pendingConfirmation ? { code: 'TIMEOUT' } : {}),
          },
        };
      });
      finalizeProduct(product, finished.flatMap(mapTargetResult));
    }
    setRunning(false);
    window.dispatchEvent(new CustomEvent('digikala-panel-presence-refresh'));
    if (failedProducts) {
      toast.warning(`انتقال پایان یافت؛ ${failedProducts} کالا نیاز به بررسی دارد`);
    } else {
      toast.success('انتقال گروهی با موفقیت کامل پایان یافت');
    }
  }

  const pct = products.length ? Math.round((doneCount / products.length) * 100) : 0;
  const statusFa: Record<RowStatus, string> = {
    pending: 'در صف',
    running: 'در حال انجام',
    done: 'موفق',
    partial: 'ناقص',
    pending_reconciliation: 'نیازمند بررسی مجدد',
    error: 'خطا',
    needs_input: 'نیازمند تکمیل',
    skipped: 'رد شد',
  };
  const statusColor: Record<RowStatus, string> = {
    pending: 'text.secondary',
    running: 'info.main',
    done: 'success.main',
    partial: 'warning.main',
    pending_reconciliation: 'warning.dark',
    error: 'error.main',
    needs_input: 'warning.main',
    skipped: 'warning.main',
  };

  return {
    open,
    onClose,
    products,
    sourceVendorId,
    vendors,
    setVendors,
    targetVendor: targetVendors[0] ?? '',
    setTargetVendor: (v: string) => updateTargetVendors(v ? [v] : []),
    targetVendors,
    setTargetVendors: updateTargetVendors,
    confirm,
    setConfirm,
    running,
    setRunning,
    rows,
    setRows,
    doneCount,
    setDoneCount,
    patchRow,
    variantsForProduct,
    run,
    pct,
    statusFa,
    statusColor,
    reconcileJob,
    retrySelection,
    retryPreviewOpen,
    setRetryPreviewOpen,
    retrying,
    resultKey,
    toggleRetrySelection,
    selectedRetryItems,
    retrySelected,
    previewing,
    previewReady,
    previewVariantCount,
    previewBlockedCount,
    previewTransfer,
    packageDimensionsByProduct,
    setPackageDimensionsByProduct,
    sourceSnapshots,
    destinationSnapshots,
    creationRulesByTarget,
    sizeGuideOverridesByTarget,
    setSizeGuideValue,
  };
}
