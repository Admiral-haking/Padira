import { DgkVariantsResponse } from '@/services/digikala/products';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { DGK_SYSTEM_PROMPT } from '../constants/system-prompt';
import { DGK_USER_PROMPT_TEMPLATE } from '../constants/user-prompt-template';
import {
  compactCategoriesForPrompt,
  compactDigikalaProduct,
  compactProductTypeForPrompt,
} from '@/ai/prompt-payloads';
import {
  fetchProductImages,
  downloadAndUploadImagesParallel,
  downloadAndUploadImage,
  analyzeImageWithAI,
} from '@/services/digikala/dgk-image-utils';
import {
  type IPrefix,
  type VariantFormValue,
  LARGE_VARIANT_COUNT,
  AI_PROMPT_VARIANT_LIMIT,
  GALLERY_IMAGES_NORMAL,
  GALLERY_IMAGES_LARGE,
  VARIANT_IMAGE_CONCURRENCY,
  DRAFT_KEY_PREFIX,
  uniqueStrings,
  mergeDigikalaGalleryImageUrls,
  cleanImageUrl,
  compactDigikalaVariant,
  variantCodeKey,
  copyTextToClipboard,
  normalizeGeneratedVariants,
  convertNormalizedDigikalaPricesToToman,
  sanitizeGeneratedAttributeValues,
  parseGeneratedProductResponse,
  uploadImagesByUrl,
  persistImportDraft,
  mapGeneratedCategoryIds,
  digikalaSupplierCode,
  digikalaSiteCode,
  normalizeDigikalaSupplierCode,
  normalizeDigikalaVariantItems,
} from './variant-helpers';
import { readReservedVariantSession, writeReservedVariantSession } from './variant-session';
import { useVariantSelection } from './variant-selection';
import { useVariantBulkActivation } from './use-variant-bulk-activation';
import { loadAccountingPrefixes, loadDigikalaVariants } from './variant-loading';
import {
  formatDigikalaImportValidationIssues,
  validateDigikalaImportDraft,
} from './product-import-validation-api';

export function useVariantController({
  product_id,
  vendorId,
  product,
  categories,
  types,
}: {
  product_id: number;
  vendorId: string;
  product: string;
  categories?: any[];
  types?: any[];
}) {
  const PRODUCT_VARIANTS_TIMEOUT_MS = 30_000;
  const BARCODE_PREFIXES_TIMEOUT_MS = 12_000;
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<DgkVariantsResponse>();
  const [asking, setAsking] = useState(false);
  const [prefixes, setPrefixes] = useState<IPrefix[]>();
  const [prefixSelected, setPrefixSelected] = useState('');
  const [start, setStart] = useState(0);
  const [includeVariantImagesForAi, setIncludeVariantImagesForAi] = useState(true);
  const [variantImageAsPrimary, setVariantImageAsPrimary] = useState(true);
  const [reservedCodes, setReservedCodes] = useState<Record<string, string>>({});
  const [activeCodeKey, setActiveCodeKey] = useState<string>('');
  const [copiedCodeKeys, setCopiedCodeKeys] = useState<Set<string>>(new Set());
  const codeRowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const selection = useVariantSelection(response?.data.items ?? []);
  const {
    selectedVariants,
    setSelectedVariants,
    selectableVariantIds,
    allVariantsSelected,
    someVariantsSelected,
    toggleSelectVariant,
    toggleSelectAllVariants,
  } = selection;

  /** Patch a variant's `active` flag in local state by its DGK variant id. */
  function patchActiveLocal(dgkVariantId: number, active: boolean) {
    setResponse((current) => {
      if (!current) return current;
      return {
        ...current,
        data: {
          ...current.data,
          items: current.data.items.map((item) =>
            Number(item.product_variant_id || item.id) === dgkVariantId
              ? { ...item, active }
              : item,
          ),
        },
      };
    });
  }

  const { bulkBusy, bulkProgress, bulkSetActivation } = useVariantBulkActivation({
    vendorId,
    items: response?.data.items ?? [],
    selectedVariants,
    onPatched: patchActiveLocal,
  });

  const missingCodeItems = useMemo(
    () => response?.data.items.filter((item) => !digikalaSupplierCode(item)) ?? [],
    [response],
  );

  const getReservedCode = (item: any, index: number): string => {
    const reserved = reservedCodes[variantCodeKey(item, index)];
    if (reserved) return reserved;
    return '';
  };

  useEffect(() => {
    if (!activeCodeKey) return;
    codeRowRefs.current[activeCodeKey]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }, [activeCodeKey]);

  function handleLoadProducts() {
    // Restore reserved codes from session storage (survives dialog close/reopen)
    const savedSession = readReservedVariantSession(product_id);
    if (savedSession?.prefixSelected && savedSession.reservedCodes) {
      setPrefixSelected(savedSession.prefixSelected);
      setStart(savedSession.start || 0);
      setReservedCodes(savedSession.reservedCodes);
      setActiveCodeKey(Object.keys(savedSession.reservedCodes)[0] ?? '');
    }
    let remaining = 2;
    function endLoading() {
      if (--remaining === 0) setLoading(false);
    }

    setLoading(true);
    loadDigikalaVariants(product_id, vendorId, PRODUCT_VARIANTS_TIMEOUT_MS)
      .then((res) => {
        const items = normalizeDigikalaVariantItems(res?.data?.items);
        // Different Digikala responses have used different names for the
        // seller code. Normalize them once so the UI and import flow agree.
        const normalizedItems = items;
        setResponse({ ...res, data: { ...res.data, items: normalizedItems } });
        // Check if we restored data from sessionStorage
        const session = readReservedVariantSession(product_id);
        const hasSessionData = Boolean(
          session?.prefixSelected &&
          session.reservedCodes &&
          Object.keys(session.reservedCodes).length,
        );
        if (!hasSessionData) {
          setReservedCodes({});
          setActiveCodeKey('');
          setStart(0);
          setPrefixSelected(
            normalizedItems.length > 0 &&
              normalizedItems.every((item: any) => digikalaSupplierCode(item))
              ? '__existing__'
              : '',
          );
        } else {
          // Apply session codes to the response items
          if (session?.prefixSelected) setPrefixSelected(session.prefixSelected);
          if (session?.start) setStart(session.start);
          if (session?.reservedCodes) {
            setReservedCodes(session.reservedCodes);
            setActiveCodeKey(Object.keys(session.reservedCodes)[0] ?? '');
          }
        }
      })
      .catch(() => toast.error('خطا در بارگیری واریانت‌های دیجی‌کالا'))
      .finally(endLoading);

    loadAccountingPrefixes(BARCODE_PREFIXES_TIMEOUT_MS)
      .then((res) => setPrefixes(res.data))
      .catch(() => {
        toast.error('خطا در بارگیری کدهای حسابداری');
        setPrefixes([]);
      })
      .finally(endLoading);
  }

  async function validateOrRepairGeneratedDraft(
    draft: Record<string, any>,
    digikalaItems: any[],
    selectedProductType: any,
  ): Promise<Record<string, any>> {
    let validation = await validateDigikalaImportDraft(draft);
    if (validation.valid) return validation.draft;

    if (validation.issues.some((issue) => issue.path[0] === 'productTypeId')) {
      throw new Error(formatDigikalaImportValidationIssues(validation.issues));
    }

    toast.info('پاسخ هوش مصنوعی با قرارداد سرور سازگار نبود؛ در حال اصلاح خودکار...');
    const repairResponse = await axios.post('/api/ai/extract', {
      model: 'deepseek-v4-flash',
      messages: [
        {
          role: 'system',
          content: `${DGK_SYSTEM_PROMPT}\n\nREPAIR MODE (MANDATORY):\nThe previous JSON was rejected by the server validator. Return ONLY a corrected JSON object in the same output contract. Preserve every valid field and SKU. Fix every issue listed below. Do not return form-error objects, display labels when a catalog key is required, null, markdown, or explanations.\n\nSERVER VALIDATION ISSUES:\n${formatDigikalaImportValidationIssues(validation.issues)}`,
        },
        {
          role: 'user',
          content: JSON.stringify({
            invalidDraft: {
              title: draft.title,
              slug: draft.slug,
              description: draft.description,
              brand: draft.brand,
              seoTitle: draft.seoTitle,
              seoDescription: draft.seoDescription,
              attributeValues: draft.attributeValues,
              variants: (draft.variants ?? []).map((variant: any) => ({
                sku: variant.sku,
                attributeValues: variant.attributeValues,
              })),
            },
            productType: selectedProductType,
            sourceVariants: digikalaItems.map(compactDigikalaVariant),
          }),
        },
      ],
      temperature: 0,
      response_format: { type: 'json_object' },
    });

    const repaired = parseGeneratedProductResponse(
      repairResponse.data?.choices?.[0]?.message?.content,
    );
    const repairedVariants = Array.isArray(repaired.variants) ? repaired.variants : draft.variants;
    draft.attributeValues = sanitizeGeneratedAttributeValues(
      repaired.attributeValues ?? draft.attributeValues,
    );
    draft.variants = convertNormalizedDigikalaPricesToToman(
      normalizeGeneratedVariants(repairedVariants, digikalaItems, selectedProductType),
    );
    for (const variant of draft.variants) {
      variant.attributeValues = sanitizeGeneratedAttributeValues(variant.attributeValues);
      const attributes = variant.attributeValues as Record<string, any>;
      if (typeof attributes.weightGrams !== 'number' || attributes.weightGrams <= 0) {
        attributes.weightGrams = 1;
      }
    }

    validation = await validateDigikalaImportDraft(draft);
    if (!validation.valid) {
      throw new Error(
        `پیش‌نویس حتی پس از اصلاح خودکار معتبر نشد:\n${formatDigikalaImportValidationIssues(validation.issues)}`,
      );
    }
    return validation.draft;
  }

  async function handleTalkToDeepseek(selectedType: string, selectedId: string) {
    if (!response?.data.items) return toast.error('واریانت‌های دیجی‌کالا بارگیری نشده‌اند.');
    const digikalaItems = response.data.items.map((item, index) => ({
      ...item,
      supplier_code:
        digikalaSupplierCode(item) || digikalaSiteCode(item) || getReservedCode(item, index),
    }));
    if (digikalaItems.some((x) => !x.supplier_code))
      return toast.error('برای همه واریانت‌ها کد حسابداری رزرو یا ثبت نشده است.', {
        duration: 2e4,
      });
    const largeImport = digikalaItems.length >= LARGE_VARIANT_COUNT;
    const variantsForPrompt = largeImport
      ? digikalaItems.slice(0, AI_PROMPT_VARIANT_LIMIT)
      : digikalaItems;
    if (largeImport) {
      toast.info('محصول پرتعداد است؛ روی نمونه واریانت پردازش می‌شود و بقیه خودکار تکمیل می‌گردد.');
    }
    setAsking(true);

    // Step 1: Fetch all product gallery images from Digikala
    let galleryImageUrls: string[] = [];
    const imageAnalysisResults: string[] = [];
    try {
      toast.info('در حال دریافت تصاویر محصول از دیجی‌کالا...');
      const productImages = await fetchProductImages(product_id);
      galleryImageUrls = mergeDigikalaGalleryImageUrls(productImages.gallery || [], digikalaItems);

      if (galleryImageUrls.length > 0) {
        toast.success(`${galleryImageUrls.length} تصویر از گالری محصول دریافت شد`);
        const variantImagesToAnalyze = includeVariantImagesForAi
          ? uniqueStrings(digikalaItems.map((v) => v.image_src).filter(Boolean)).slice(
              0,
              largeImport ? 4 : 10,
            )
          : [];
        const imagesToAnalyze = uniqueStrings([
          ...galleryImageUrls.slice(0, largeImport ? 2 : 3),
          ...variantImagesToAnalyze,
        ]).slice(0, largeImport ? 6 : 12);
        // Probe with one image before fanning out. Vision analysis is off unless
        // AI_IMAGE_ANALYSIS is set, and firing all of them at once meant a
        // disabled feature still cost a round-trip per image on every import.
        const [probe, ...rest] = imagesToAnalyze;
        const first = probe ? await analyzeImageWithAI(probe) : '';
        if (first) {
          imageAnalysisResults.push(first);
          const analysisResults = await Promise.all(
            rest.map((imgUrl) => analyzeImageWithAI(imgUrl).catch(() => '')),
          );
          for (const analysis of analysisResults) {
            if (analysis) imageAnalysisResults.push(analysis);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch product images:', error);
      galleryImageUrls = mergeDigikalaGalleryImageUrls([], digikalaItems);
      toast.warning(
        galleryImageUrls.length
          ? 'گالری دیجی‌کالا در دسترس نیست؛ تصاویر موجود واریانت‌ها استفاده می‌شوند.'
          : 'تصاویر دیجی‌کالا در دسترس نیست؛ پیش از ثبت محصول تصاویر را تکمیل کنید.',
      );
    }

    const galleryImagesForPrompt = galleryImageUrls.slice(
      0,
      largeImport ? GALLERY_IMAGES_LARGE : GALLERY_IMAGES_NORMAL,
    );
    const allVariantImageUrls = includeVariantImagesForAi
      ? uniqueStrings(digikalaItems.map((v) => v.image_src).filter(Boolean))
      : [];
    const variantImagesForPrompt = allVariantImageUrls.slice(0, largeImport ? 20 : 60);
    const allProductImages = [...new Set([...galleryImagesForPrompt, ...variantImagesForPrompt])];

    // Send compacted payloads, not raw API/DB documents: the model only reads a
    // handful of fields from each, and the rest bill as input tokens every import.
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
      enhancedPrompt += `\n\nPRODUCT IMAGE ANALYSIS (AI vision analysis of product photos):\n${imageAnalysisResults.join('\n---\n')}\n\nUse this visual analysis to better understand the product's material, color, style, and features for generating accurate attribute values and descriptions.`;
    }

    // NOTE: the gallery URLs are deliberately NOT sent. Media is resolved below
    // from the marketplace data and overwrites whatever the model would produce,
    // so asking for mediaIds only bought a few thousand output tokens of long
    // Digikala URLs — enough to push the reply past its budget and truncate it.

    try {
      // Digikala import must always use the server-side AI gateway. A stale
      // browser `llm` override could bypass the configured provider and fail
      // with an unrelated/expired key.
      const aiResponse = await axios.post('/api/ai/extract', {
        model: 'deepseek-v4-flash',
        messages: [
          { role: 'system', content: DGK_SYSTEM_PROMPT },
          { role: 'user', content: enhancedPrompt },
        ],
        temperature: 0,
        response_format: { type: 'json_object' },
      });

      let object = parseGeneratedProductResponse(aiResponse.data.choices[0]?.message?.content);
      if (!Object.keys(object).length)
        toast.warning('پاسخ هوش مصنوعی ناقص بود؛ اطلاعات واقعی دیجی‌کالا مبنا قرار گرفت.');
      object.productTypeId = selectedId;

      const slugPrefix = String(product_id);
      const toEnglishDigits = (value: string) =>
        value
          .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
          .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));

      const faToLatinMap: Record<string, string> = {
        ا: 'a',
        آ: 'a',
        أ: 'a',
        إ: 'e',
        ء: '',
        ئ: 'y',
        ؤ: 'v',
        ب: 'b',
        پ: 'p',
        ت: 't',
        ث: 's',
        ج: 'j',
        چ: 'ch',
        ح: 'h',
        خ: 'kh',
        د: 'd',
        ذ: 'z',
        ر: 'r',
        ز: 'z',
        ژ: 'zh',
        س: 's',
        ش: 'sh',
        ص: 's',
        ض: 'z',
        ط: 't',
        ظ: 'z',
        ع: 'a',
        غ: 'gh',
        ف: 'f',
        ق: 'q',
        ک: 'k',
        ك: 'k',
        گ: 'g',
        ل: 'l',
        م: 'm',
        ن: 'n',
        و: 'v',
        ه: 'h',
        ة: 'h',
        ی: 'y',
        ي: 'y',
        ى: 'y',
      };

      const transliteratedSlugSource = Array.from(
        toEnglishDigits(String(object?.slug ?? object?.title ?? '')),
      )
        .map((char) => faToLatinMap[char] ?? char)
        .join('');

      const normalizedSlugToken = transliteratedSlugSource
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '');

      const safeSlugToken = normalizedSlugToken || slugPrefix;
      object.slug =
        safeSlugToken === slugPrefix || safeSlugToken.startsWith(slugPrefix + '-')
          ? safeSlugToken
          : slugPrefix + '-' + safeSlugToken;

      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(object.slug)) {
        object.slug = slugPrefix;
      }

      const categoryOptions = (Array.isArray(categories) ? categories : [])
        .map((category: any) => ({
          id: String(category?.id ?? category?._id ?? '').trim(),
          name: String(category?.name ?? '').trim(),
          path: String(category?.path ?? category?.name ?? '').trim(),
        }))
        .filter((category: any) => /^[0-9a-fA-F]{24}$/.test(category.id));

      const mappedCategories = mapGeneratedCategoryIds(object?.categories, categoryOptions);

      object.categories = Array.from(new Set(mappedCategories));
      if (!object.categories.length && categoryOptions.length) {
        object.categories = [categoryOptions[0].id];
      }

      object.dgkImport = {
        vendorId,
        productId: product_id,
        variants: digikalaItems.map((item) => ({
          product_variant_id: item.product_variant_id,
          product_id: item.product_id,
          supplier_code: item.supplier_code,
          marketplace_seller_stock: item.marketplace_seller_stock,
          price_sale: item.price_sale,
          title: item.title,
        })),
      };

      // Build the variants from the marketplace data, keeping only attributeValues
      // from the model. Everything else is derived, so the only sanitation left is
      // on the values the model actually authored.
      let selectedProductType: unknown;
      try {
        selectedProductType = JSON.parse(selectedType);
      } catch {
        selectedProductType = undefined;
      }
      object.variants = normalizeGeneratedVariants(
        object.variants,
        digikalaItems,
        selectedProductType,
      );
      for (const variant of object.variants) {
        variant.attributeValues = sanitizeGeneratedAttributeValues(variant.attributeValues);
        const attributes = variant.attributeValues as Record<string, any>;
        if (typeof attributes.weightGrams !== 'number' || attributes.weightGrams <= 0) {
          attributes.weightGrams = 1;
        }
      }

      // The model response is not allowed to cross into the draft redirect
      // until the server has parsed the exact nested payload used by createProduct.
      // Prices are converted from Digikala Rial to the site's Toman form unit first.
      object.variants = convertNormalizedDigikalaPricesToToman(object.variants);
      object = await validateOrRepairGeneratedDraft(object, digikalaItems, selectedProductType);

      // Step 3: Process all images using server-side API (no CORS issues)
      toast.info(
        largeImport ? 'در حال آپلود فشرده تصاویر محصول پرتعداد...' : 'در حال آپلود تصاویر محصول...',
      );

      // Prompt sampling must never limit the persisted product gallery.
      const galleryForUpload = uniqueStrings(galleryImageUrls);
      const uploadedGalleryMediaIds =
        galleryForUpload.length > 0
          ? await downloadAndUploadImagesParallel(galleryForUpload, VARIANT_IMAGE_CONCURRENCY)
          : [];
      if (uploadedGalleryMediaIds.length > 0) {
        toast.success(`${uploadedGalleryMediaIds.length} تصویر گالری آپلود شد`);
      }
      const missingGalleryCount = galleryForUpload.length - uploadedGalleryMediaIds.length;
      if (missingGalleryCount > 0) {
        toast.warning(
          `${missingGalleryCount} تصویر گالری آپلود نشد؛ گالری محصول نیازمند تکمیل است.`,
          {
            duration: 20000,
          },
        );
      }

      const variantImageMediaMap = await uploadImagesByUrl(
        uniqueStrings(digikalaItems.map((item) => item.image_src).filter(Boolean)),
        VARIANT_IMAGE_CONCURRENCY,
      );

      // Attach real, uploaded media: the variant's own Digikala image first (it is
      // the primary), then the shared gallery. Image URLs are never taken from the
      // model — it has no way to know one that isn't already in this list.
      for (let index = 0; index < object.variants.length; index++) {
        const variant = object.variants[index] as VariantFormValue;

        const variantItem = digikalaItems[index];
        const variantImageUrl = variantItem?.image_src ? cleanImageUrl(variantItem.image_src) : '';
        const variantMediaId = variantImageUrl
          ? variantImageMediaMap.get(variantImageUrl)
          : undefined;

        variant.mediaIds = Array.from(
          new Set([...(variantMediaId ? [variantMediaId] : []), ...uploadedGalleryMediaIds]),
        );
      }

      // Media IDs are produced by our own upload endpoint, so run the same
      // server gate once more immediately before persisting and redirecting.
      object = await validateOrRepairGeneratedDraft(object, digikalaItems, selectedProductType);

      const draftKey = persistImportDraft(product_id, object);
      const serialized = JSON.stringify(object);
      if (draftKey) {
        window.open(`/admin/catalog/products/save?draft=${encodeURIComponent(draftKey)}`, '_blank');
        toast.success('پیش‌نویس محصول آمادهٔ بررسی شد.');
      } else if (serialized.length < 1800) {
        window.open(`/admin/catalog/products/save?obj=${encodeURIComponent(serialized)}`, '_blank');
        toast.success('پیش‌نویس محصول آمادهٔ بررسی شد.');
      } else {
        toast.error('حجم محصول زیاد است و مرورگر نتوانست پیش‌نویس ایمپورت را نگه دارد.');
      }
    } catch (error) {
      console.error('AI extraction failed:', error);
      const responseData = axios.isAxiosError(error) ? error.response?.data : undefined;
      const message =
        typeof responseData?.error === 'string'
          ? responseData.error
          : error instanceof Error && error.message
            ? error.message
            : 'خطا در تبدیل کردن جزئیات کالا.';
      toast.error(message);
    } finally {
      setAsking(false);
    }
  }

  useEffect(handleLoadProducts, []);

  function persistReservedCodes(
    nextReservedCodes: Record<string, string>,
    prefix = prefixSelected,
    nextStart = start,
  ) {
    writeReservedVariantSession(product_id, {
      prefixSelected: prefix,
      start: nextStart,
      reservedCodes: nextReservedCodes,
    });
  }

  async function handleCopyAccountingCode(item: any, index: number, accountingCode: string) {
    if (!accountingCode) return;

    try {
      await copyTextToClipboard(accountingCode);

      // A copied/reserved code is a site code, not proof that Digikala accepted
      // it. Keep it blue until the next authoritative Digikala read-back
      // returns supplier_code.
      const updatedItems = (response?.data.items ?? []).map((row, idx) =>
        idx === index ? { ...row, site_supplier_code: accountingCode } : row,
      );
      const nextItemIndex = updatedItems.findIndex(
        (row, idx) =>
          idx > index &&
          !String(row?.supplier_code ?? '').trim() &&
          !String(row?.site_supplier_code ?? '').trim(),
      );
      const nextActiveKey =
        nextItemIndex >= 0 ? variantCodeKey(updatedItems[nextItemIndex], nextItemIndex) : '';

      setResponse((current) => {
        if (!current) return current;
        return {
          ...current,
          data: {
            ...current.data,
            items: current.data.items.map((row, idx) =>
              idx === index ? { ...row, site_supplier_code: accountingCode } : row,
            ),
          },
        };
      });

      setReservedCodes((prev) => {
        const next = { ...prev };
        delete next[variantCodeKey(item, index)];
        persistReservedCodes(next, prefixSelected, start);
        return next;
      });
      setActiveCodeKey(nextActiveKey);
      setCopiedCodeKeys((current) => new Set(current).add(variantCodeKey(item, index)));

      toast.success('کد ' + accountingCode + ' کپی شد.');
    } catch {
      toast.error('کپی کد انجام نشد.');
    }
  }

  return {
    product_id,
    vendorId,
    product,
    categories,
    types,
    loading,
    setLoading,
    response,
    setResponse,
    asking,
    setAsking,
    prefixes,
    setPrefixes,
    prefixSelected,
    setPrefixSelected,
    start,
    setStart,
    includeVariantImagesForAi,
    setIncludeVariantImagesForAi,
    variantImageAsPrimary,
    setVariantImageAsPrimary,
    reservedCodes,
    setReservedCodes,
    activeCodeKey,
    copiedCodeKeys,
    setCopiedCodeKeys,
    setActiveCodeKey,
    codeRowRefs,
    bulkBusy,
    bulkProgress,
    selectedVariants,
    setSelectedVariants,
    selectableVariantIds,
    allVariantsSelected,
    someVariantsSelected,
    toggleSelectVariant,
    toggleSelectAllVariants,
    patchActiveLocal,
    bulkSetActivation,
    missingCodeItems,
    getReservedCode,
    handleLoadProducts,
    handleTalkToDeepseek,
    persistReservedCodes,
    handleCopyAccountingCode,
  };
}
