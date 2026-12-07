import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import axios from 'axios';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { DGK_SYSTEM_PROMPT } from '../constants/system-prompt';
import {
  compactCategoriesForPrompt,
  compactDigikalaProduct,
  compactProductTypeForPrompt,
} from '@/ai/prompt-payloads';
import { DGK_USER_PROMPT_TEMPLATE } from '../constants/user-prompt-template';
import {
  fetchProductImages,
  downloadAndUploadImagesParallel,
  downloadAndUploadImage,
  analyzeImageWithAI,
} from '@/services/digikala/dgk-image-utils';
import DgkStockPatchControl from './stock-patch-control';
import type { CompareResponse, IPrefix, Props } from './compare-variants-types';
import {
  UNIT_OPTIONS,
  LARGE_VARIANT_COUNT,
  AI_PROMPT_VARIANT_LIMIT,
  IMAGE_UPLOAD_CONCURRENCY,
  cleanImageUrl,
  mergeDigikalaGalleryImageUrls,
  compactDigikalaVariant,
  normalizeGeneratedVariants,
  sanitizeGeneratedAttributeValues,
  parseGeneratedProductResponse,
  uploadImagesByUrl,
  RESERVED_CODES_CMP_PREFIX,
  applyReservedCodes,
  assignReservedCodes,
} from './compare-variants-helpers';

const COMPARE_TIMEOUT_MS = 30_000;
const BARCODE_PREFIXES_TIMEOUT_MS = 12_000;

export function useCompareDgkVariantsController({
  vendorId,
  productId,
  product,
  productTitle,
  categories,
  types,
  onImported,
}: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [response, setResponse] = useState<CompareResponse>();
  const [prefixes, setPrefixes] = useState<IPrefix[]>([]);
  const [reservingCodes, setReservingCodes] = useState(false);

  const missingVariants = useMemo(
    () => response?.variants.filter((item) => !item.exists) || [],
    [response],
  );
  const hasMissingSupplierCode = missingVariants.some((item) => !item.supplier_code);

  function handleLoadCompare() {
    setLoading(true);
    axios
      .get<CompareResponse>(`/api/digikala/products/${productId}/compare?vendorId=${vendorId}`, {
        timeout: COMPARE_TIMEOUT_MS,
      })
      // The reservation is browser-local until the import succeeds. Merge it
      // into the authoritative API response after the response exists; applying
      // it before the request used to be a no-op and the request erased it.
      .then((res) => setResponse(applyReservedCodes(res.data, productId)))
      .catch((err) =>
        toast.error(err?.response?.data?.error || 'خطا در مقایسه واریانت های دیجی کالا'),
      )
      .finally(() => setLoading(false));
    axios
      .get<IPrefix[]>('/api/barcode', { timeout: BARCODE_PREFIXES_TIMEOUT_MS })
      .then((res) => setPrefixes(Array.isArray(res.data) ? res.data : []))
      .catch(() => setPrefixes([]));
  }

  async function handleReserveMissingCodes(prefix: string) {
    const variantsWithoutCode = missingVariants.filter(
      (item) => !String(item.supplier_code ?? '').trim(),
    );
    if (!variantsWithoutCode.length) {
      toast.info('همه واریانت‌های جدید کد فروشنده دارند.');
      return;
    }

    setReservingCodes(true);
    try {
      // Reserve the complete missing set atomically so every imported variant
      // gets a distinct seller code in one counter update.
      const { data } = await axios.patch('/api/barcode', {
        prefix,
        inc: variantsWithoutCode.length,
      });
      const codes = Array.isArray(data?.codes)
        ? data.codes.map((item: unknown) => String(item))
        : [];
      if (!codes.length) {
        throw new Error('reserved_codes_missing');
      }
      if (codes.length < variantsWithoutCode.length) {
        throw new Error('reserved_codes_incomplete');
      }

      // Assign the single code to the first variant without supplier code
      setResponse((current) => {
        if (!current) return current;
        const variants = assignReservedCodes(current.variants, codes);
        // Persist to sessionStorage
        try {
          const saveKey = `${RESERVED_CODES_CMP_PREFIX}${productId}`;
          const reserved: Record<string, string> = {};
          variants.forEach((item) => {
            const code = String(item.supplier_code ?? '').trim();
            if (code) {
              reserved[String(item.product_variant_id || item.id)] = code;
            }
          });
          sessionStorage.setItem(saveKey, JSON.stringify({ reservedCodes: reserved }));
        } catch {}
        return { ...current, variants };
      });

      toast.success(
        `${codes.length.toLocaleString('fa-IR')} کد فروشنده رزرو و به واریانت‌ها اختصاص داده شد.`,
      );
    } catch {
      toast.error('رزرو کد حسابداری برای واریانت‌های جدید انجام نشد.');
    } finally {
      setReservingCodes(false);
    }
  }

  async function handleImportMissing() {
    if (!response?.product) return toast.error('محصول متناظر در دیتابیس پیدا نشد.');
    if (!missingVariants.length) return toast.info('واریانت جدیدی برای وارد کردن وجود ندارد.');
    if (hasMissingSupplierCode)
      return toast.error('برای وارد کردن، همه واریانت های جدید باید کد فروشنده داشته باشند.');

    const selectedType = types?.find(
      (item) => `${item.id || item._id}` === response.product?.productTypeId,
    );
    if (!selectedType) return toast.error('نوع محصول متناظر پیدا نشد.');

    setImporting(true);
    try {
      // Step 1: Fetch all product gallery images from Digikala
      let galleryImageUrls: string[] = [];
      const imageAnalysisResults: string[] = [];
      try {
        toast.info('در حال دریافت تصاویر محصول از دیجی‌کالا...');
        const productImages = await fetchProductImages(productId);
        galleryImageUrls = mergeDigikalaGalleryImageUrls(productImages.gallery, missingVariants);

        if (galleryImageUrls.length > 0) {
          toast.success(`${galleryImageUrls.length} تصویر از گالری محصول دریافت شد`);
          const imagesToAnalyze = galleryImageUrls.slice(0, 2);
          for (const imgUrl of imagesToAnalyze) {
            try {
              const analysis = await analyzeImageWithAI(imgUrl);
              if (analysis) imageAnalysisResults.push(analysis);
            } catch {}
          }
        }
      } catch (error) {
        console.error('Failed to fetch product images:', error);
        galleryImageUrls = mergeDigikalaGalleryImageUrls([], missingVariants);
      }

      const largeImport = missingVariants.length >= LARGE_VARIANT_COUNT;
      const variantsForPrompt = largeImport
        ? missingVariants.slice(0, AI_PROMPT_VARIANT_LIMIT)
        : missingVariants;
      if (largeImport) {
        toast.info(
          'تعداد واریانت‌های جدید زیاد است؛ AI روی نمونه کار می‌کند و بقیه خودکار تکمیل می‌شوند.',
        );
      }

      // Same compaction as the fresh-import path: raw marketplace/DB documents
      // are mostly fields the model never reads but always bills for.
      let enhancedPrompt = DGK_USER_PROMPT_TEMPLATE.replace(
        '{{productJson}}',
        JSON.stringify(compactDigikalaProduct(product)),
      )
        .replace('{{variantsJson}}', JSON.stringify(variantsForPrompt.map(compactDigikalaVariant)))
        .replace(
          '{{productTypeAttributesJson}}',
          JSON.stringify(compactProductTypeForPrompt(selectedType)),
        )
        .replace('{{categoriesJson}}', JSON.stringify(compactCategoriesForPrompt(categories)));

      if (imageAnalysisResults.length > 0) {
        enhancedPrompt += `\n\nPRODUCT IMAGE ANALYSIS (AI vision analysis):\n${imageAnalysisResults.join('\n---\n')}\nUse this for better attribute and description generation.`;
      }

      const aiResponse = await axios.post('/api/ai/extract', {
        model: 'deepseek-v4-flash',
        messages: [
          { role: 'system', content: DGK_SYSTEM_PROMPT },
          { role: 'user', content: enhancedPrompt },
        ],
        temperature: 0,
        response_format: { type: 'json_object' },
      });

      const object = parseGeneratedProductResponse(aiResponse.data.choices[0]?.message?.content);
      if (!Object.keys(object).length)
        toast.warning('پاسخ هوش مصنوعی ناقص بود؛ اطلاعات واقعی دیجی‌کالا مبنا قرار گرفت.');
      const variants = normalizeGeneratedVariants(object.variants, missingVariants, selectedType);

      // normalizeGeneratedVariants derives every marketplace field; only the
      // model-authored attributeValues still need sanitising.
      for (const variant of variants) {
        variant.attributeValues = sanitizeGeneratedAttributeValues(variant.attributeValues);
        const attributes = variant.attributeValues as Record<string, any>;
        if (typeof attributes.weightGrams !== 'number' || attributes.weightGrams <= 0) {
          attributes.weightGrams = 1;
        }
      }

      // Step 2: Upload all gallery images using server-side API (no CORS issues)
      toast.info('در حال آپلود تصاویر محصول...');
      const uploadedGalleryMediaIds =
        galleryImageUrls.length > 0
          ? await downloadAndUploadImagesParallel(galleryImageUrls, IMAGE_UPLOAD_CONCURRENCY)
          : [];
      const variantImageMediaMap = await uploadImagesByUrl(
        missingVariants.map((item) => item.image_src).filter(Boolean),
        IMAGE_UPLOAD_CONCURRENCY,
      );

      // Step 3: attach the uploaded media — the variant's own image first, then the
      // shared gallery. Image URLs never come from the model.
      for (let index = 0; index < variants.length; index++) {
        const variant = variants[index];
        variant.priceAmount = (variant.priceAmount || 0) / 10;
        variant.offerAmount = (variant.offerAmount || 0) / 10;

        const variantItem = missingVariants[index];
        const variantMediaId = variantItem?.image_src
          ? variantImageMediaMap.get(cleanImageUrl(variantItem.image_src))
          : undefined;

        variant.mediaIds = Array.from(
          new Set([...(variantMediaId ? [variantMediaId] : []), ...uploadedGalleryMediaIds]),
        );
      }

      const importResponse = await axios.post(
        `/api/digikala/products/${productId}/missing-variants`,
        {
          vendorId,
          variants,
          dgkVariants: missingVariants,
          productAttributes:
            object.attributeValues && typeof object.attributeValues === 'object'
              ? object.attributeValues
              : undefined,
        },
      );

      const expectedImages = new Set([
        ...galleryImageUrls,
        ...missingVariants.map((item) => item.image_src).filter(Boolean),
      ]).size;
      const uploadedImages = new Set([
        ...uploadedGalleryMediaIds,
        ...Array.from(variantImageMediaMap.values()),
      ]).size;
      if (uploadedImages < expectedImages) {
        toast.warning(
          `واردات انجام شد، اما ${expectedImages - uploadedImages} تصویر منتقل نشد؛ نتیجه در لاگ ثبت شد.`,
        );
      }
      const syncSummary = importResponse.data.initialSyncSummary;
      const importedMessage = `${importResponse.data.importedCount || 0} واریانت وارد شد${importResponse.data.skippedCount ? `؛ ${importResponse.data.skippedCount} مورد از قبل وجود داشت` : ''}.`;
      if (syncSummary?.failed > 0) {
        toast.error(
          `${importedMessage} همگام‌سازی ${syncSummary.failed} مورد مقصد ناموفق بود؛ از بخش اختلاف موجودی دوباره ارسال کنید.`,
        );
      } else if (syncSummary?.skipped > 0) {
        toast.warning(
          `${importedMessage} برای ${syncSummary.skipped} مورد مقصدی برای همگام‌سازی پیدا نشد.`,
        );
      } else {
        toast.success(importedMessage);
      }
      handleLoadCompare();
      if (onImported) {
        await onImported();
      }
    } catch (error) {
      // The import endpoint deliberately returns a specific, actionable cause
      // (missing site product, duplicate code, validation, etc.). Hiding it
      // behind one generic toast made a failed manual transfer impossible to
      // diagnose from the admin panel.
      const responseData = axios.isAxiosError(error) ? error.response?.data : undefined;
      const message =
        typeof responseData?.error === 'string'
          ? responseData.error
          : error instanceof Error && error.message
            ? error.message
            : 'خطا در وارد کردن واریانت‌های جدید.';
      toast.error(message);
    } finally {
      setImporting(false);
    }
  }

  useEffect(() => {
    if (open) handleLoadCompare();
  }, [open]);

  return {
    vendorId,
    productId,
    product,
    productTitle,
    categories,
    types,
    onImported,
    open,
    setOpen,
    loading,
    setLoading,
    importing,
    setImporting,
    response,
    setResponse,
    prefixes,
    setPrefixes,
    reservingCodes,
    setReservingCodes,
    missingVariants,
    hasMissingSupplierCode,
    handleLoadCompare,
    handleReserveMissingCodes,
    handleImportMissing,
  };
}
