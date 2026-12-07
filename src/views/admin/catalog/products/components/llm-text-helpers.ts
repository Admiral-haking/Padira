import type z from 'zod';

export type AIProductChatDialogProps = {
  categories: any[];
  productTypes: any[];
  onTypeUpdate: (obj: any) => any | Promise<null | string>;
  open?: boolean;
  onClose?: () => void;
  title?: string;
  formError?: string | null;
  createEmptyVariant: VoidFunction;
  schema: z.ZodObject;
  append: (value: any, options?: any) => any;
  remove: (value: number) => any;
};

export interface LLMToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // raw JSON string
  };
}

const FUNCTION_LABELS: Record<string, string> = {
  set_values: 'ثبت مقادیر',
  set_value: 'ثبت مقدار',
  variants_append: 'ثبت واریانت',
  variants_remove: 'حذف واریانت',
  attributes_append: 'ثبت ویژگی',
  attributes_remove: 'حذف ویژگی',
  update_product_type: 'به روز رسانی نوع محصول',
  check_errors: 'بررسی خطاهای فرم',
  set_variant_mediaIds: 'انتخاب تصویر',
  set_variant_primary_media: 'انتخاب تصویر اصلی واریانت',
  read_marketplace_connections: 'بررسی اتصال مارکت‌پلیس‌ها',
  read_digikala_parent_product: 'خواندن کالای مادر دیجی‌کالا',
};

// Matched longest-name-first so `set_values` isn't mangled into "ثبت مقدارs" by
// the `set_value` prefix.
const FUNCTION_NAME_PATTERN = new RegExp(
  Object.keys(FUNCTION_LABELS)
    .sort((a, b) => b.length - a.length)
    .join('|'),
  'g',
);

export function translateFunctions(txt: string) {
  return txt.replace(FUNCTION_NAME_PATTERN, (name) => FUNCTION_LABELS[name] ?? name);
}

export function getMediaIds(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && !!item.trim())
    : [];
}

/**
 * Compact snapshot of the form for a tool result.
 *
 * Every tool used to answer with `JSON.stringify(getValues())`. Tool results stay
 * in the message history for the rest of the chat, so a product with many variants
 * meant re-sending its full media-id lists on every subsequent turn — the cost grew
 * quadratically in tool calls, for ids the model cannot act on.
 *
 * The model still sees every value it reasons about; media is reduced to a count,
 * because the mediaIds themselves are supplied separately (and only when relevant)
 * by the image-context block on the user message.
 */
export function summarizeProductForm(values: Record<string, any>): string {
  const variants = Array.isArray(values?.variants) ? values.variants : [];
  return JSON.stringify({
    productId: values?.id ?? values?._id,
    productTypeId: values?.productTypeId,
    title: values?.title,
    slug: values?.slug,
    description: values?.description,
    brand: values?.brand,
    status: values?.status,
    seoTitle: values?.seoTitle,
    seoDescription: values?.seoDescription,
    categories: values?.categories,
    attributeValues: values?.attributeValues,
    variants: variants.map((variant: Record<string, any>, index: number) => ({
      index,
      // `_id` marks an existing row whose identity must be preserved on save.
      ...(variant?._id ? { _id: variant._id } : {}),
      sku: variant?.sku,
      active: variant?.active,
      priceModel: variant?.priceModel,
      priceAmount: variant?.priceAmount,
      priceUnit: variant?.priceUnit,
      inventoryTracking: variant?.inventoryTracking,
      inventoryQuantity: variant?.inventoryQuantity,
      barcode: variant?.barcode,
      offerEnabled: variant?.offerEnabled,
      offerAmount: variant?.offerAmount,
      attributeValues: variant?.attributeValues,
      imageCount: getMediaIds(variant?.mediaIds).length,
    })),
  });
}
