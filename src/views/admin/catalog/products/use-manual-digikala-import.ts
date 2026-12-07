import { useState, type Dispatch, type SetStateAction } from 'react';
import { toast } from 'sonner';
import type { UseFormReturn } from 'react-hook-form';
import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductTypeOption } from './product-dto-types';
import {
  fetchDigikalaProductSource,
  uploadDigikalaImageByUrl,
  type DigikalaImportedVariant,
} from './product-import-api';
import {
  normalizeDigikalaImportText,
  selectProductTypeForDigikalaImport,
} from './product-import-mapping';
import { buildImportedAttributeValues } from './product-import-attribute-mapping';
import { buildImportedSitePrices, buildDefaultValues } from './save-form-helpers';
import type { ProductFormValues } from './save-types';
import { ensureWeightVariantAttribute } from './product-normalizers';
import { parseWeightGrams } from '@/services/digikala/product-prompt-source';
import { normalizeDigikalaImageUrl } from '@/services/digikala/dgk-image-utils';
import {
  formatDigikalaImportValidationIssues,
  validateDigikalaImportDraft,
} from '@/views/admin/digikala/components/product-import-validation-api';

type Options = {
  source: string;
  productTypes: ProductTypeOption[];
  methods: Pick<UseFormReturn<ProductFormValues>, 'reset'>;
  setImportContext: Dispatch<SetStateAction<unknown>>;
};

export function useManualDigikalaImport({
  source,
  productTypes,
  methods,
  setImportContext,
}: Options) {
  const [manualImporting, setManualImporting] = useState(false);

  async function handleManualDigikalaImport() {
    const normalizedSource = source.trim();
    if (!normalizedSource) {
      toast.error('لینک یا کد محصول دیجی‌کالا را وارد کنید.');
      return;
    }

    setManualImporting(true);
    try {
      const payload = await fetchDigikalaProductSource(normalizedSource);
      const imported = payload.product;
      setImportContext(payload.dgkImport ?? null);
      const selectedType = selectProductTypeForDigikalaImport(productTypes, imported);
      if (!selectedType) throw new Error('هیچ نوع محصولی برای ساخت فرم در دسترس نیست.');

      const normalize = normalizeDigikalaImportText;
      const sourceSpecs = new Map<string, string>();
      (imported.specifications ?? []).forEach((spec) => {
        (spec.values ?? []).forEach((value: string) =>
          sourceSpecs.set(normalize(spec.title), value),
        );
      });
      const selectedAttributes = Array.isArray(selectedType.attributes)
        ? selectedType.attributes
        : [];
      const variantDefs = ensureWeightVariantAttribute(selectedAttributes.filter((a) => a.variant));
      const importedVariants = imported.variants?.length ? imported.variants : [{}];
      const mappedAttributes = buildImportedAttributeValues({
        attributes: selectedAttributes,
        variants: importedVariants as DigikalaImportedVariant[],
        specifications: sourceSpecs,
      });
      let variantIndex = 0;
      const variants = (imported.variants?.length ? imported.variants : [{}]).map(
        (variant: DigikalaImportedVariant) => {
          const attributeValues = mappedAttributes.variant[variantIndex++] ?? {};
          const importedWeight = parseWeightGrams(variant.weightGrams);
          if (importedWeight && !attributeValues.weightGrams) {
            attributeValues.weightGrams = importedWeight;
          }
          const price = Math.max(0, Math.floor(Number(variant.sellingPriceRial ?? 0) / 10));
          const reference = Math.max(0, Math.floor(Number(variant.recommendedPriceRial ?? 0) / 10));
          const discount = Number(variant.discountPercent ?? 0);
          const offerAmount = discount > 0 && reference > price ? price : undefined;
          return {
            sku: String(variant.digikalaVariantId ?? imported.productId ?? ''),
            barcode: variant.supplierCode || '',
            active: true,
            priceModel: 'fixed' as const,
            priceAmount: price || reference,
            sitePrices: buildImportedSitePrices(variant, price || reference),
            priceUnit: 'unit',
            inventoryTracking: 'unit',
            inventoryQuantity: Number(variant.stock ?? 0) || 0,
            offerEnabled: offerAmount !== undefined,
            offerAmount,
            offerStartsAt: '',
            offerEndsAt: '',
            offerLabel: discount > 0 ? `${discount}% تخفیف` : '',
            mediaIds: [],
            attributeValues,
          };
        },
      );
      const attributeValues = mappedAttributes.global;

      const gallery = Array.isArray(imported.images) ? imported.images.filter(Boolean) : [];
      const mediaCache = new Map<string, Promise<string | null>>();
      const failedImageUrls = new Set<string>();
      const uploadMedia = (imageUrl: unknown): Promise<string | null> => {
        const normalizedUrl = normalizeDigikalaImageUrl(imageUrl);
        if (!normalizedUrl) return Promise.resolve(null);
        const cached = mediaCache.get(normalizedUrl);
        if (cached) return cached;
        const request = uploadDigikalaImageByUrl(normalizedUrl)
          .catch(() => null)
          .then((id) => {
            if (!id) failedImageUrls.add(normalizedUrl);
            return id;
          });
        mediaCache.set(normalizedUrl, request);
        return request;
      };

      const uploadMany = async (imageUrls: unknown[]): Promise<string[]> => {
        const uniqueUrls = Array.from(
          new Set(
            imageUrls
              .map(
                (imageUrl) =>
                  String(imageUrl ?? '')
                    .trim()
                    .split('#', 1)[0],
              )
              .filter(Boolean),
          ),
        );
        const uploaded = new Map<string, string>();
        let cursor = 0;
        const worker = async () => {
          while (cursor < uniqueUrls.length) {
            const index = cursor++;
            const url = uniqueUrls[index];
            const id = await uploadMedia(url);
            if (id) uploaded.set(url, id);
          }
        };
        // Keep the browser responsive while allowing image-heavy imports to
        // finish without serial network round-trips.
        await Promise.all(Array.from({ length: Math.min(5, uniqueUrls.length) }, () => worker()));
        return uniqueUrls.flatMap((url) => {
          const id = uploaded.get(url);
          return id ? [id] : [];
        });
      };

      const galleryMediaIds = await uploadMany(gallery);
      for (let index = 0; index < variants.length; index += 1) {
        const variant = variants[index] as { mediaIds: string[] };
        const variantImages = Array.isArray(imported.variants?.[index]?.images)
          ? (imported.variants[index]?.images?.filter(Boolean) ?? [])
          : [];
        const ids = await uploadMany(variantImages);
        variant.mediaIds = ids.length ? ids : galleryMediaIds;
      }

      if (failedImageUrls.size > 0) {
        toast.warning(
          `${failedImageUrls.size.toLocaleString('fa-IR')} تصویر از دیجی‌کالا دریافت نشد؛ اطلاعات کالا وارد شد و تصاویر ناموفق برای تلاش دوباره مشخص هستند.`,
          { duration: 10_000 },
        );
      }

      const draft = {
        ...buildDefaultValues(undefined, [selectedType]),
        productTypeId: selectedType.id,
        title: imported.titleFa || '',
        slug: `${imported.productId || ''}-${normalize(imported.titleFa).replace(/\s+/g, '-')}`.replace(
          /-+/g,
          '-',
        ),
        description: imported.description || imported.shortReview || '',
        brand: imported.brand || '',
        status: 'draft',
        attributeValues,
        variants,
      } satisfies ProductFormValues;
      const validation = await validateDigikalaImportDraft(draft);
      if (!validation.valid) {
        throw new Error(
          `اطلاعات واردشده قبل از نمایش در فرم معتبر نیست:\n${formatDigikalaImportValidationIssues(validation.issues)}`,
        );
      }
      methods.reset(validation.draft as ProductFormValues);
      const unmatchedColors = variants.filter((variant) =>
        variantDefs.some(
          (attribute: AttributeDef) =>
            attribute.kind === 'color' && !variant.attributeValues[attribute.key],
        ),
      ).length;
      toast.success(
        unmatchedColors
          ? `اطلاعات خوانده شد؛ ${unmatchedColors} واریانت رنگِ قابل نگاشت ندارد و قبل از ذخیره بررسی کنید.`
          : `اطلاعات ${variants.length.toLocaleString('fa-IR')} واریانت بدون هوش مصنوعی وارد فرم شد.`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'ورود دستی محصول انجام نشد.');
    } finally {
      setManualImporting(false);
    }
  }

  return { manualImporting, handleManualDigikalaImport };
}
