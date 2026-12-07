'use client';

import { axiosRequest } from '@/utils/axios-request';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { SourceVariant, RowState } from './become-seller-dialog';
import {
  dgkActive,
  dgkColorName,
  dgkSalePriceRial,
  dgkSizeName,
  dgkSellableStock,
} from './variant-helpers';
import {
  waitForDigikalaTransferOperation,
  type DigikalaTransferOperationUpdate,
} from '@/services/digikala/transfer-client';
import { buildDigikalaTransferPayload } from '@/services/digikala/transfer-payload';
import { pickDigikalaSellerCode } from '@/services/digikala/supplier-code';
import {
  missingRequiredDigikalaSizeGuideFields,
  buildDigikalaThemeValueIndex,
  normalizeDigikalaSizeGuideNumber,
  resolveDigikalaThemeValueId,
  resolveDigikalaSizeGuideValues,
  type DigikalaSizeGuideField,
} from '@/services/digikala/creation-contract';
import { validateDigikalaTransferRows } from '@/services/digikala/transfer-form-validation';
import { mapDigikalaVariantThemeIds } from '@/services/digikala/transfer-planner';
import { mergeDigikalaEnrichedVariants } from '@/services/digikala/bulk-transfer-size-guide';
import { sourceSnapshotVariantsToTransferRows } from '@/services/digikala/transfer-source-rows';
import type { DigikalaPackageDimensionsInput } from '@/services/digikala/transfer-payload';

export function useBecomeSellerDialogController({
  productId,
  productTitle,
  sourceVendorId,
}: {
  productId: number;
  productTitle: string;
  sourceVendorId: string;
}) {
  const [open, setOpen] = useState(false);
  const [vendors, setVendors] = useState<string[]>([]);
  const [targetVendor, setTargetVendor] = useState('');
  const [rows, setRows] = useState<RowState[]>([]);
  const [sourceSnapshot, setSourceSnapshot] = useState<Record<string, unknown> | null>(null);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  const [creationRules, setCreationRules] = useState<Record<string, unknown> | null>(null);
  const [creationRulesWarning, setCreationRulesWarning] = useState<string | null>(null);
  const [creationRulesDeferred, setCreationRulesDeferred] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [previewElapsedSeconds, setPreviewElapsedSeconds] = useState(0);
  const [previewTimedOut, setPreviewTimedOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [packageDimensions, setPackageDimensions] = useState<DigikalaPackageDimensionsInput>({});
  const [result, setResult] = useState<{ ok: boolean; message: string; data?: unknown } | null>(
    null,
  );
  const previewAbortRef = useRef<AbortController | null>(null);
  const previewGenerationRef = useRef(0);
  const submitLockRef = useRef(false);

  function closeDialog() {
    previewGenerationRef.current += 1;
    previewAbortRef.current?.abort();
    previewAbortRef.current = null;
    setPreviewing(false);
    setOpen(false);
  }

  useEffect(
    () => () => {
      previewGenerationRef.current += 1;
      previewAbortRef.current?.abort();
    },
    [],
  );

  useEffect(() => {
    if (!previewing) return;
    const startedAt = Date.now();
    setPreviewElapsedSeconds(0);
    const timer = window.setInterval(
      () => setPreviewElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [previewing]);

  // Load the other Digikala vendors (exclude the source).
  useEffect(() => {
    if (!open) return;
    axiosRequest('/api/vendors?service=dgk', { credentials: 'include' })
      .then((r) => r.json())
      .then((j) => {
        const list: string[] = Array.isArray(j?.vendors) ? j.vendors : [];
        setVendors(list.filter((v) => v !== sourceVendorId));
      })
      .catch(() => setVendors([]));
  }, [open, sourceVendorId]);

  // Load the source product's variants to pre-fill price/stock/seller-code.
  useEffect(() => {
    if (!open) return;
    setLoadingVariants(true);
    axiosRequest(
      `/api/digikala/transfer-source-snapshot?sourceVendorId=${encodeURIComponent(sourceVendorId)}&productId=${encodeURIComponent(productId)}`,
      {
        credentials: 'include',
      },
    )
      .then((r) => r.json())
      .then((j) => {
        setSourceSnapshot(j?.snapshot && typeof j.snapshot === 'object' ? j.snapshot : null);
        const sourceProduct =
          j?.snapshot?.product && typeof j.snapshot.product === 'object' ? j.snapshot.product : {};
        const sourceDimensions =
          sourceProduct.packageDimensions && typeof sourceProduct.packageDimensions === 'object'
            ? sourceProduct.packageDimensions
            : {};
        setPackageDimensions((current) => ({
          ...current,
          weight: String(
            current.weight ?? sourceProduct.package_weight ?? sourceDimensions.weight ?? '',
          ),
          width: String(
            current.width ?? sourceProduct.package_width ?? sourceDimensions.width ?? '',
          ),
          length: String(
            current.length ?? sourceProduct.package_length ?? sourceDimensions.length ?? '',
          ),
          height: String(
            current.height ?? sourceProduct.package_height ?? sourceDimensions.height ?? '',
          ),
        }));
        const items: SourceVariant[] =
          j?.snapshot && typeof j.snapshot === 'object'
            ? (sourceSnapshotVariantsToTransferRows(j.snapshot) as unknown as SourceVariant[])
            : Array.isArray(j?.data?.items)
              ? j.data.items
              : [];
        setRows(
          items.map((it) => {
            const canonicalPrice = Number(it.price);
            const canonicalStock = Number(it.stock);
            return {
              ...it,
              product_variant_id: Number(it.product_variant_id),
              title: it.title ?? `واریانت ${it.product_variant_id}`,
              image_src: it.image_src,
              // Canonical snapshot prices are already Toman. Fall back to the
              // raw Seller API Rial value only when the snapshot has no price.
              price: String(
                Number.isFinite(canonicalPrice) && canonicalPrice > 0
                  ? Math.round(canonicalPrice)
                  : Math.max(0, Math.round(dgkSalePriceRial(it) / 10)),
              ),
              // Zero is a valid source stock and must not be replaced by a
              // default or by the local catalogue value.
              stock: String(
                Number.isFinite(canonicalStock)
                  ? Math.max(0, canonicalStock)
                  : dgkSellableStock(it),
              ),
              // Keep only the real Digikala seller code. A local barcode or a
              // generated fallback is not a valid transfer identity.
              seller_code: pickDigikalaSellerCode(it),
              color: String(it.color ?? '').trim() || dgkColorName(it),
              size: String(it.size ?? '').trim() || dgkSizeName(it),
              color_id:
                (it.color_id ?? it.source_color_id)
                  ? String(it.color_id ?? it.source_color_id)
                  : undefined,
              size_id:
                (it.size_id ?? it.source_size_id)
                  ? String(it.size_id ?? it.source_size_id)
                  : undefined,
              source_color_id: it.source_color_id ?? it.color_id,
              source_size_id: it.source_size_id ?? it.size_id,
              warranty_id: it.warranty_id,
              shipping_type: typeof it.shipping_type === 'string' ? it.shipping_type : undefined,
              site: typeof it.site === 'string' ? it.site : undefined,
              lead_time: it.lead_time,
              is_active: it.is_active,
              sizes: it.sizes,
              order_limit: Math.max(1, Number(it.order_limit ?? it.maximum_per_order) || 5),
              active: dgkActive(it),
              size_guide: it.size_guide ?? it.sizeGuide ?? it.sizes,
              theme_values: it.theme_values,
            };
          }),
        );
      })
      .catch(() => toast.error('خطا در بارگیری واریانت‌های محصول مبدأ'))
      .finally(() => setLoadingVariants(false));
  }, [open, productId, sourceVendorId]);

  function reset() {
    setPreview(null);
    setSourceSnapshot(null);
    setCreationRules(null);
    setCreationRulesWarning(null);
    setCreationRulesDeferred(false);
    setResult(null);
    setConfirm(false);
    setPackageDimensions({});
    setPreviewTimedOut(false);
    setPreviewElapsedSeconds(0);
  }

  function selectTargetVendor(value: string) {
    if (value === targetVendor) return;
    reset();
    setRows((current) =>
      current.map((row) => ({
        ...row,
        color_id: row.source_color_id ? String(row.source_color_id) : undefined,
        size_id: row.source_size_id ? String(row.source_size_id) : undefined,
      })),
    );
    setTargetVendor(value);
  }

  const updateRow = useCallback(
    (
      id: number,
      field: 'price' | 'stock' | 'seller_code' | 'color_id' | 'size_id',
      value: string,
    ) => {
      setRows((prev) =>
        prev.map((r) => (r.product_variant_id === id ? { ...r, [field]: value } : r)),
      );
    },
    [],
  );

  const sizeGuideRule =
    creationRules?.sizeGuide && typeof creationRules.sizeGuide === 'object'
      ? (creationRules.sizeGuide as { required?: boolean; fields?: DigikalaSizeGuideField[] })
      : undefined;
  const sizeGuideFields = useMemo(
    () => (Array.isArray(sizeGuideRule?.fields) ? sizeGuideRule.fields : []),
    [sizeGuideRule?.fields],
  );
  const sizeGuideRequired = sizeGuideRule?.required === true;

  const updateRowSizeGuide = useCallback(
    (id: number, fieldId: string, rawValue: string) => {
      setRows((current) =>
        current.map((row) => {
          if (row.product_variant_id !== id) return row;
          const values = new Map(
            resolveDigikalaSizeGuideValues(sizeGuideFields, row.size_guide).map((item) => [
              item.id,
              item.value,
            ]),
          );
          const value = normalizeDigikalaSizeGuideNumber(rawValue);
          if (value !== undefined) values.set(fieldId, value);
          else values.delete(fieldId);
          return {
            ...row,
            size_guide: [...values].map(([guideId, guideValue]) => ({
              id: guideId,
              value: guideValue,
            })),
          };
        }),
      );
    },
    [sizeGuideFields],
  );

  const getRowSizeGuideValue = useCallback(
    (row: RowState, fieldId: string): number | '' => {
      return (
        resolveDigikalaSizeGuideValues(sizeGuideFields, row.size_guide).find(
          (item) => item.id === fieldId,
        )?.value ?? ''
      );
    },
    [sizeGuideFields],
  );

  const missingSizeGuideCount = sizeGuideRequired
    ? rows.reduce(
        (count, row) =>
          count + missingRequiredDigikalaSizeGuideFields(sizeGuideFields, row.size_guide).length,
        0,
      )
    : 0;
  const validation = validateDigikalaTransferRows(rows, {
    variantTheme:
      typeof creationRules?.variantTheme === 'string' ? creationRules.variantTheme : undefined,
  });

  async function call(step: 'preview' | 'prepare' | 'submit', refreshAi = false) {
    if (step === 'submit' && submitLockRef.current) return;
    if (!targetVendor) {
      toast.error('فروشنده‌ی مقصد را انتخاب کنید');
      return;
    }
    if (step === 'submit' && !validation.valid) {
      toast.error(validation.summary || 'فیلدهای واریانت را اصلاح کنید');
      return;
    }
    if (step === 'submit' && !preview) {
      toast.error('ابتدا بررسی واجد شرایط را اجرا کنید');
      return;
    }
    if (step === 'prepare' && !creationRulesDeferred) {
      toast.error('ابتدا بررسی واجد شرایط را اجرا کنید');
      return;
    }
    if (step === 'prepare' && !confirm) {
      toast.error('برای ثبت اولیهٔ فروشنده، تأیید عملیات را فعال کنید');
      return;
    }
    if (step === 'submit' && missingSizeGuideCount > 0) {
      toast.error('راهنمای سایز اجباری مقصد را برای همهٔ واریانت‌ها کامل کنید');
      return;
    }
    if (step === 'submit') submitLockRef.current = true;
    // React state is asynchronous, so the button's disabled state alone cannot
    // prevent two same-tick clicks from launching two seller-queue requests.
    if (step === 'preview' && previewAbortRef.current) return;
    const isRulesStep = step === 'preview' || step === 'prepare';
    const setter = isRulesStep ? setPreviewing : setSubmitting;
    const previewGeneration = isRulesStep
      ? previewGenerationRef.current + 1
      : previewGenerationRef.current;
    const previewController = isRulesStep ? new AbortController() : null;
    if (previewController) {
      previewGenerationRef.current = previewGeneration;
      previewAbortRef.current?.abort();
      previewAbortRef.current = previewController;
    }
    setter(true);
    if (isRulesStep) {
      setPreviewTimedOut(false);
      setPreviewElapsedSeconds(0);
    }
    setResult(null);
    try {
      const payload =
        step === 'prepare'
          ? { targetVendorId: targetVendor, product_id: productId, step: 'prepare' as const }
          : buildDigikalaTransferPayload({
              targetVendorId: targetVendor,
              productId,
              step,
              rows,
              packageDimensions,
            });
      const r = await axiosRequest(
        step === 'submit' ? '/api/digikala/transfer-operations' : '/api/digikala/become-seller',
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            ...(step === 'submit' ? { sourceVendorId } : {}),
          }),
          // Eligibility is read-only and safe to retry. Do not trap an operator
          // behind Digikala's seller-wide read queue for minutes.
          // Admission performs a source snapshot and destination preflight
          // before returning the durable operation id. Those reads can be
          // rate-limited by Digikala; aborting at 15s loses the operation id
          // and falsely reports a marketplace timeout in the UI.
          timeoutMs: step === 'submit' ? 120_000 : step === 'prepare' ? 60_000 : 35_000,
          signal: previewController?.signal,
        },
      );
      if (isRulesStep && previewGeneration !== previewGenerationRef.current) return;
      let json = await r.json().catch(() => null);
      if (!r.ok) {
        const msg = json?.error || `خطای ${r.status}`;
        if (step === 'preview') setPreview(null);
        setResult({ ok: false, message: msg, data: json });
        return;
      }
      if (step === 'submit' && json?.operation?.operationId) {
        const operationId = String(json.operation.operationId);
        const transfer = await waitForDigikalaTransferOperation(operationId, {
          onUpdate: (update: DigikalaTransferOperationUpdate) => {
            const completed = Number(update.progress?.completed ?? 0);
            const total = Number(update.progress?.total ?? rows.length);
            setResult({
              ok: false,
              message:
                update.status === 'running'
                  ? `در حال انتقال · ${completed.toLocaleString('fa-IR')} از ${Math.max(total, rows.length).toLocaleString('fa-IR')}`
                  : update.status === 'pending_reconciliation'
                    ? 'در حال تطبیق نتیجه با پنل مقصد؛ دوباره ارسال نکنید'
                    : 'در صف انتقال',
              data: {
                operationId,
                status: update.status,
                stage: update.stage,
                children: update.children,
                safeToRetry: update.safeToRetry,
              },
            });
          },
        });
        json = {
          variantResults: transfer.variantResults,
          creationRules: transfer.creationRules,
          operationId,
          status: transfer.status,
          stage: transfer.stage,
          children: transfer.children,
          safeToRetry: transfer.safeToRetry,
        };
      }
      if (isRulesStep) {
        let enrichmentWarning: string | null = null;
        if (step === 'preview') setPreview((json?.beSeller as Record<string, unknown>) ?? {});
        const receivedRules =
          json?.creationRules && typeof json.creationRules === 'object'
            ? (json.creationRules as Record<string, unknown>)
            : null;
        setCreationRules(receivedRules);
        if (step === 'preview' && receivedRules) {
          try {
            const enrichmentResponse = await axiosRequest('/api/digikala/transfer-enrichment', {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sourceVendorId,
                targetVendorId: targetVendor,
                productId,
                rules: receivedRules,
                refreshAi,
              }),
              timeoutMs: 120_000,
            });
            const enrichment = await enrichmentResponse.json().catch(() => null);
            const enrichedVariants = Array.isArray(enrichment?.variants)
              ? enrichment.variants
              : null;
            if (!enrichmentResponse.ok && !enrichedVariants) {
              enrichmentWarning = String(
                enrichment?.error ||
                  'فیلدهای ناقص از مبدأ خوانده نشدند و تکمیل خودکار نیز نتیجهٔ معتبر نداشت.',
              );
            } else if (enrichedVariants) {
              if (enrichment?.ok === false || (enrichment?.issues?.length ?? 0) > 0) {
                enrichmentWarning =
                  'برخی فیلدها با اطمینان کافی تکمیل نشدند؛ موارد معتبر اعمال شدند.';
              }
              const mergedVariants = mergeDigikalaEnrichedVariants(rows, enrichedVariants);
              setSourceSnapshot(
                enrichment.snapshot && typeof enrichment.snapshot === 'object'
                  ? {
                      ...enrichment.snapshot,
                      variants:
                        mergedVariants.length > 0
                          ? mergedVariants
                          : (enrichment.snapshot as Record<string, any>).variants,
                    }
                  : sourceSnapshot,
              );
              setRows((current) => mergeDigikalaEnrichedVariants(current, enrichedVariants));
              if (enrichment.packageDimensions) {
                setPackageDimensions((current) => ({
                  ...enrichment.packageDimensions,
                  ...current,
                }));
              }
              const inferred = Number(enrichment?.provenance?.length ?? 0);
              if (inferred > 0)
                toast.info(
                  `${inferred.toLocaleString('fa-IR')} فیلد ناقص با DeepSeek تکمیل و اعتبارسنجی شد.`,
                );
            }
          } catch {
            enrichmentWarning =
              'تکمیل خودکار فیلدهای ناقص در دسترس نیست؛ انتقال بدون مقدار معتبر انجام نمی‌شود.';
          }
        }
        if (receivedRules && Array.isArray(receivedRules.themes)) {
          const receivedThemes = receivedRules.themes as Array<Record<string, unknown>>;
          const themeValues = (kind: string) => {
            const theme = receivedThemes.find(
              (item: any) => String(item?.type ?? item?.themeType ?? '').toLowerCase() === kind,
            ) as any;
            return Array.isArray(theme?.values) ? theme.values : [];
          };
          const colorIndex = buildDigikalaThemeValueIndex(themeValues('colored'));
          const sizeIndex = buildDigikalaThemeValueIndex(themeValues('sized'));
          setRows((current) =>
            current.map((row) => {
              const mapped = mapDigikalaVariantThemeIds(
                row as unknown as Record<string, unknown>,
                receivedRules as any,
              );
              return {
                ...row,
                ...mapped,
                color_id:
                  (mapped.color_id != null ? String(mapped.color_id) : undefined) ||
                  row.color_id ||
                  resolveDigikalaThemeValueId(colorIndex, row.color).id?.toString(),
                size_id:
                  (mapped.size_id != null ? String(mapped.size_id) : undefined) ||
                  row.size_id ||
                  resolveDigikalaThemeValueId(sizeIndex, row.size).id?.toString(),
              };
            }),
          );
        }
        setCreationRulesDeferred(step === 'preview' && json?.creationRulesDeferred === true);
        setCreationRulesWarning(
          enrichmentWarning ||
            (step === 'prepare'
              ? null
              : typeof json?.creationRulesWarning === 'string'
                ? json.creationRulesWarning
                : null),
        );
        toast.success(
          step === 'prepare'
            ? 'فروشنده ثبت اولیه شد و قوانین واقعی مقصد دریافت شد؛ اکنون راهنمای سایز را تکمیل کنید.'
            : 'اطلاعات واجد شرایط بودن دریافت شد',
        );
      } else {
        if (json?.creationRules && typeof json.creationRules === 'object') {
          setCreationRules(json.creationRules as Record<string, unknown>);
          setCreationRulesDeferred(false);
          setCreationRulesWarning(null);
        }
        const vr: any[] = Array.isArray(json?.variantResults) ? json.variantResults : [];
        const okCount = vr.filter(
          (r) =>
            (r.created === 'already_exists' && r.readback?.verified === true) ||
            (r.created === 'ok' && r.readback?.verified === true),
        ).length;
        const hasPending = vr.some(
          (r) => r.readback?.pending === true || r.created === 'readback_pending',
        );
        const message =
          okCount === vr.length && vr.length > 0
            ? `ثبت و تأیید شد — ${okCount.toLocaleString('fa-IR')} از ${vr.length.toLocaleString('fa-IR')} واریانت`
            : hasPending
              ? `ثبت پذیرفته شد اما نتیجه قطعی نیست — ${okCount.toLocaleString('fa-IR')} از ${vr.length.toLocaleString('fa-IR')} واریانت؛ بررسی مجدد لازم است`
              : `انتقال تأیید نشد — ${okCount.toLocaleString('fa-IR')} از ${vr.length.toLocaleString('fa-IR')} واریانت تأیید شد`;
        setResult({
          ok: okCount === vr.length && vr.length > 0,
          message,
          data: {
            operationId: json?.operationId,
            status: json?.status,
            stage: json?.stage,
            children: json?.children,
            safeToRetry: json?.safeToRetry === true,
            assign: json?.assign,
            variantTheme: json?.variantTheme,
            variantResults: vr,
          },
        });
        if (okCount === vr.length && vr.length > 0) {
          toast.success('افزودن به پنل مقصد انجام و تأیید شد');
        } else {
          toast.warning('انتقال کامل تأیید نشد؛ جزئیات هر واریانت را بررسی کنید');
        }
      }
    } catch (e) {
      if (isRulesStep && previewGeneration !== previewGenerationRef.current) return;
      const code = String((e as { code?: unknown })?.code ?? '');
      const message = e instanceof Error ? e.message : String(e ?? '');
      const cancelled =
        previewController?.signal.aborted === true ||
        code === 'ERR_CANCELED' ||
        /cancel(?:led|ed)/i.test(message);
      const timedOut = code === 'ECONNABORTED' || /timeout/i.test(message);
      if (!cancelled) {
        if (step === 'preview') setPreviewTimedOut(timedOut);
        setResult({
          ok: false,
          message: timedOut
            ? 'پاسخ دیجی‌کالا بیش از ۳۵ ثانیه طول کشید. چیزی ثبت نشده است؛ چند لحظه بعد دوباره «بررسی واجد شرایط» را بزنید.'
            : message || 'خطا در ارتباط با سرور',
        });
      }
    } finally {
      if (step === 'submit') submitLockRef.current = false;
      if (!isRulesStep || previewGeneration === previewGenerationRef.current) {
        setter(false);
      }
      if (previewAbortRef.current === previewController) previewAbortRef.current = null;
    }
  }

  async function prioritizeOperation() {
    const operationId = String(
      (result?.data as { operationId?: unknown } | undefined)?.operationId ?? '',
    );
    if (!operationId) return;
    try {
      const response = await axiosRequest(
        `/api/digikala/transfer-operations/${encodeURIComponent(operationId)}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'prioritize' }),
        },
      );
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.ok)
        throw new Error(body.error || body.message || 'اولویت‌بندی ناموفق بود');
      toast.success(body.message || 'عملیات در صف اولویت گرفت');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'اولویت‌بندی ناموفق بود');
    }
  }

  const previewData = preview?.data ?? preview;
  const canSell = (() => {
    const d = previewData as Record<string, unknown> | undefined;
    const commission = d?.commission as Record<string, unknown> | undefined;
    if (commission && typeof commission.canSell === 'boolean') return commission.canSell;
    return undefined;
  })();

  return {
    productId,
    productTitle,
    sourceVendorId,
    open,
    setOpen,
    closeDialog,
    vendors,
    setVendors,
    targetVendor,
    setTargetVendor: selectTargetVendor,
    rows,
    setRows,
    loadingVariants,
    setLoadingVariants,
    preview,
    setPreview,
    creationRules,
    creationRulesWarning,
    creationRulesDeferred,
    previewing,
    previewElapsedSeconds,
    previewTimedOut,
    setPreviewing,
    submitting,
    setSubmitting,
    confirm,
    setConfirm,
    result,
    setResult,
    reset,
    updateRow,
    updateRowSizeGuide,
    getRowSizeGuideValue,
    call,
    prioritizeOperation,
    previewData,
    canSell,
    sizeGuideFields,
    sizeGuideRequired,
    missingSizeGuideCount,
    packageDimensions,
    sourceSnapshot,
    setPackageDimensions,
    validationErrors: validation.errors,
    hasValidationErrors: !validation.valid,
  };
}
