export type ProductCreationPlatform = 'digikala' | 'basalaam' | 'snapp';
export type ProductCreationSourceKind = 'local' | 'digikala' | 'json' | 'manual' | 'ai';
import {
  buildMarketplaceVariantPayload,
  type MarketplaceVariantDraft,
} from './product-creation-contract';

export type ProductCreationAttributeDraft = {
  id: string;
  value: string;
  label?: string;
  required?: boolean;
};

export type ProductCreationPhotosDetail = {
  main_image?: string;
  order?: string;
  images?: Array<Record<string, unknown>>;
};

export type ProductCreationContentSections = {
  usage: string[];
  careInstructions: string[];
  packageContents: string[];
  warnings: string[];
  specifications: Array<{ key: string; label: string; value: string }>;
  imageAlt: Array<{ imageRef: string; text: string }>;
};

export type ProductCreationFormValues = {
  vendorId: string;
  categoryId: string;
  productTypeId: string;
  brandId: string;
  name: string;
  model: string;
  saleType: 'original' | 'non_original';
  identityType: 'common' | 'exclusive';
  isIranian: boolean;
  fake: boolean;
  packageDimensions: { width: string; height: string; length: string; weight: string };
  description: string;
  advantages?: string;
  disadvantages?: string;
  seoTitle?: string;
  seoDescription?: string;
  contentSections?: ProductCreationContentSections;
  variants: MarketplaceVariantDraft[] | string;
  attributes: ProductCreationAttributeDraft[] | string;
  photosDetail: ProductCreationPhotosDetail | string;
  imageUrls: string;
  basalamPricing: { primaryPrice: string; price: string; stock: string; weight: string };
  sourceProductId?: string;
  sourceKind?: ProductCreationSourceKind;
  sourceExternalId?: string;
};

export function buildProductCreationDraft(form: ProductCreationFormValues) {
  return {
    ...(form.sourceKind === 'local' && form.sourceProductId
      ? { sourceProductId: form.sourceProductId }
      : {}),
    ...(form.sourceKind ? { source: form.sourceKind } : {}),
    ...(form.sourceExternalId ? { sourceExternalId: form.sourceExternalId } : {}),
    vendorId: form.vendorId,
    categoryId: form.categoryId,
    productTypeId: form.productTypeId,
    brandId: form.brandId,
    title: form.name,
    model: form.model,
    saleType: form.saleType,
    identityType: form.identityType,
    isIranian: form.isIranian,
    fake: form.fake,
    packageDimensions: form.packageDimensions,
    description: form.description,
    advantages: form.advantages,
    disadvantages: form.disadvantages,
    seoTitle: form.seoTitle ?? '',
    seoDescription: form.seoDescription ?? '',
    contentSections: form.contentSections ?? {
      usage: [],
      careInstructions: [],
      packageContents: [],
      warnings: [],
      specifications: [],
      imageAlt: [],
    },
    variants: form.variants,
    attributes: form.attributes,
    photosDetail: form.photosDetail,
    imageUrls: form.imageUrls,
  };
}

export function buildProductCreationPayload(
  form: ProductCreationFormValues,
  platform: ProductCreationPlatform,
  parsedVariants?: unknown,
  parsedAttributes?: unknown,
  parsedPhotos?: unknown,
) {
  const imageUrls = form.imageUrls
    .split(/\r?\n|,/)
    .map((value) => value.trim())
    .filter(Boolean);

  const rawVariants = parsedVariants ?? parseStructuredValue(form.variants, []);
  const variants = Array.isArray(rawVariants)
    ? rawVariants.map((row) =>
        isMarketplaceVariantDraft(row) ? buildMarketplaceVariantPayload(row) : row,
      )
    : [];
  const attributes = parsedAttributes ?? parseStructuredValue(form.attributes, []);
  const photosDetail = parsedPhotos ?? parseStructuredValue(form.photosDetail, {});

  return {
    vendorId: form.vendorId,
    categoryId: Number(form.categoryId),
    brandId: form.brandId,
    name: form.name,
    model: form.model || form.name,
    saleType: form.saleType,
    identityType: form.identityType,
    isIranian: form.isIranian,
    fake: form.fake,
    packageWidth: Number(form.packageDimensions.width) || undefined,
    packageHeight: Number(form.packageDimensions.height) || undefined,
    packageLength: Number(form.packageDimensions.length) || undefined,
    packageWeight:
      platform === 'basalaam'
        ? Number(form.basalamPricing.weight) || undefined
        : Number(form.packageDimensions.weight) || undefined,
    description: form.description,
    advantages: splitLines(form.advantages),
    disadvantages: splitLines(form.disadvantages),
    seoTitle: form.seoTitle ?? '',
    seoDescription: form.seoDescription ?? '',
    contentSections: form.contentSections ?? {
      usage: [],
      careInstructions: [],
      packageContents: [],
      warnings: [],
      specifications: [],
      imageAlt: [],
    },
    attributes,
    photosDetail,
    imageUrls,
    variants,
    primaryPrice: Number(form.basalamPricing.primaryPrice) || undefined,
    price: Number(form.basalamPricing.price) || undefined,
    stock: Number(form.basalamPricing.stock) || 0,
    variations: platform === 'basalaam' ? variants : undefined,
    ...(form.sourceKind === 'local' && form.sourceProductId
      ? { sourceProductId: form.sourceProductId }
      : {}),
    ...(form.sourceExternalId ? { sourceExternalId: form.sourceExternalId } : {}),
  };
}

function parseStructuredValue(value: unknown, fallback: unknown) {
  if (typeof value !== 'string') return value ?? fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function splitLines(value: unknown) {
  return String(value ?? '')
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function isMarketplaceVariantDraft(value: unknown): value is MarketplaceVariantDraft {
  return Boolean(
    value &&
    typeof value === 'object' &&
    'supplierCode' in value &&
    'price' in value &&
    'stock' in value &&
    Array.isArray((value as MarketplaceVariantDraft).attributes),
  );
}
