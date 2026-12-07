import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';
import mongoose from 'mongoose';
import { z } from 'zod';
import ProductTypeModel, {
  type ProductTypeDocument,
  type AttributeDef,
  type ColorValue,
} from '@/models/catalog/ProductType';
import ProductModel from '@/models/catalog/Product';
import {
  buildProductValidator,
  type ProductValidatorResult,
} from '@/catalog/validation/productZod';
import { nonEmptyString } from '@/catalog/validation/sharedSchemas';
import { enqueueIntegrationEvent } from '@/models/integrations/IntegrationEventOutbox';
import { currentSiteKey } from '@/services/settings/siteScope';
import { normalizeColorFamily } from '@/catalog/color-family';
import { repairColorAttribute } from './product-color';
export { normalizeColorFamily } from '@/catalog/color-family';

const PRODUCT_TYPE_REVALIDATE_PATHS = ['/catalog/product-types'];

async function revalidateProductTypeCaches(id?: string): Promise<void> {
  await revalidateTag(TAGS.CATALOG);
  if (id) {
    await revalidateTag(TAGS.PRODUCT_TYPE(id));
  }
  for (const path of PRODUCT_TYPE_REVALIDATE_PATHS) {
    await revalidatePath(path);
  }
}

const HEX_COLOR_REGEX = /^#([A-F0-9]{3}|[A-F0-9]{6})$/i;

const IMPORTED_COLOR_SWATCHES: Record<string, string> = {
  کرم: '#F5F0E1',
  cream: '#F5F0E1',
  بنفش: '#800080',
  purple: '#800080',
  آجری: '#B22222',
  brick: '#B22222',
  طلایی: '#D4AF37',
  gold: '#D4AF37',
  خاکی: '#C3B091',
  khaki: '#C3B091',
  'سبز آبی': '#2E8B8B',
  teal: '#2E8B8B',
};

function normalizeImportedSwatch(value: unknown): string {
  const raw = String(value ?? '').trim();
  const upper = raw.toUpperCase();
  if (/^#([A-F0-9]{3})$/i.test(upper)) {
    const digits = upper.slice(1);
    return `#${digits
      .split('')
      .map((char) => char + char)
      .join('')}`;
  }
  if (HEX_COLOR_REGEX.test(upper)) return `#${upper.slice(1)}`;
  const mapped = IMPORTED_COLOR_SWATCHES[raw.toLocaleLowerCase('fa-IR')];
  if (mapped) return mapped;
  let hash = 0;
  for (const char of raw) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `#${(hash >>> 0).toString(16).padStart(6, '0').slice(-6).toUpperCase()}`;
}

const colorValueInputSchema = z.preprocess(
  (input) => {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
    const value = input as Record<string, unknown>;
    return { ...value, family: normalizeColorFamily(value.family) };
  },
  z.object({
    key: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/, 'Color key must be lowercase alphanumeric with dashes'),
    name: nonEmptyString.max(200),
    swatches: z.preprocess(
      (value) => (Array.isArray(value) ? value.map(normalizeImportedSwatch) : value),
      z.array(z.string().trim().regex(HEX_COLOR_REGEX, 'Swatch must be a hex color')).min(1).max(6),
    ),
    family: z
      .enum([
        'red',
        'orange',
        'yellow',
        'green',
        'blue',
        'purple',
        'brown',
        'black',
        'white',
        'grey',
        'multi',
      ])
      .optional(),
    rtlName: z.string().trim().max(200).optional(),
    aliases: z.array(z.string().trim().max(200)).optional(),
    active: z.boolean().optional(),
  }),
);

const colorValueSchema: z.ZodType<ColorValue> = colorValueInputSchema.transform((value) =>
  normalizeColorValue(value),
);

type ColorValueInput = z.infer<typeof colorValueInputSchema>;

const attributeDefSchema: z.ZodType<AttributeDef> = z
  .object({
    key: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[a-zA-Z0-9_]+$/, 'Attribute key must be alphanumeric with optional underscore'),
    label: nonEmptyString.max(200),
    kind: z.enum(['text', 'number', 'boolean', 'enum', 'multi-enum', 'json', 'color']),
    required: z.boolean().optional(),
    variant: z.boolean().optional(),
    filterable: z.boolean().optional(),
    searchable: z.boolean().optional(),
    enumValues: z.array(nonEmptyString.max(200)).optional(),
    values: z.array(colorValueSchema).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    regex: z.string().optional(),
    unit: z.string().max(50).optional(),
  })
  .superRefine((attr, ctx) => {
    if (
      (attr.kind === 'enum' || attr.kind === 'multi-enum') &&
      (!attr.enumValues || attr.enumValues.length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'enumValues required for enum/multi-enum attributes',
        path: ['enumValues'],
      });
    }
    if (attr.min !== undefined && attr.max !== undefined && attr.min > attr.max) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'min cannot exceed max',
        path: ['min'],
      });
    }
    if (attr.kind === 'color') {
      if (!attr.values || attr.values.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'values required for color attributes',
          path: ['values'],
        });
        return;
      }
      const keys = new Set<string>();
      attr.values.forEach((value, index) => {
        // Keep malformed imported/legacy values on the validation path. Calling
        // toLowerCase directly used to turn a recoverable schema error into a
        // generic `Cannot read properties of undefined` response.
        const rawKey = typeof value?.key === 'string' ? value.key.trim() : '';
        const key = rawKey.toLowerCase();
        if (!key) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Color key is required',
            path: ['values', index, 'key'],
          });
          return;
        }
        if (keys.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Duplicate color key: ${value.key}`,
            path: ['values', index, 'key'],
          });
        }
        keys.add(key);
      });
    }
  });

export function normalizeProductTypeInput(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const payload = input as Record<string, unknown>;
  if (!Array.isArray(payload.attributes)) return input;

  const attributes = payload.attributes.map((rawAttribute) => {
    if (!rawAttribute || typeof rawAttribute !== 'object' || Array.isArray(rawAttribute)) {
      return rawAttribute;
    }
    const attribute = rawAttribute as Record<string, unknown>;
    if (attribute.kind !== 'color' || !Array.isArray(attribute.values)) return rawAttribute;

    // Imported product types can contain duplicate keys and legacy names such
    // as "brown"/"قهوه ای". Repair them before Zod sees the array, otherwise
    // the validator rejects a recoverable catalog inconsistency.
    const values = attribute.values.map((rawValue) => {
      if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) {
        return rawValue;
      }
      return rawValue;
    });
    const repairableValues = values.filter((value): value is ColorValue =>
      Boolean(value && typeof value === 'object' && !Array.isArray(value)),
    );
    if (repairableValues.length !== values.length) return rawAttribute;
    return repairColorAttribute({
      ...attribute,
      values: repairableValues,
    } as AttributeDef & { values: ColorValue[] }).attribute;
  });
  return { ...payload, attributes };
}

const productTypeBaseSchema = z.object({
  name: nonEmptyString.max(200),
  version: z.number().int().positive().optional(),
  attributes: z.array(attributeDefSchema).default([]),
});

const productTypeInputSchema = z.preprocess(normalizeProductTypeInput, productTypeBaseSchema);
const productTypeUpdateSchema = z.preprocess(
  normalizeProductTypeInput,
  productTypeBaseSchema.partial(),
);

function ensureUniqueAttributeKeys(attributes: AttributeDef[]): void {
  const keys = new Set<string>();
  attributes.forEach((attr) => {
    if (keys.has(attr.key)) {
      throw new Error(`Duplicate attribute key: ${attr.key}`);
    }
    keys.add(attr.key);
  });
}

function normalizeColorValue(input: ColorValue | ColorValueInput): ColorValue {
  const key = input.key.trim().toLowerCase();
  const swatches = input.swatches.map((swatch: string) => {
    const upper = swatch.trim().toUpperCase();
    if (/^#([A-F0-9]{3})$/.test(upper)) {
      const digits = upper.slice(1);
      const expanded = digits
        .split('')
        .map((char: string) => char.repeat(2))
        .join('');
      return `#${expanded}`;
    }
    if (HEX_COLOR_REGEX.test(upper)) {
      return `#${upper.slice(1)}`;
    }
    return upper;
  });

  const hasMultiple = swatches.length > 1;
  const family = input.family ?? inferColorFamily(input.key, input.name, hasMultiple);

  return {
    key,
    name: input.name.trim(),
    swatches,
    family,
    rtlName: input.rtlName?.trim() || undefined,
    aliases:
      input.aliases
        ?.map((alias: string) => alias.trim())
        .filter((alias: string) => alias.length > 0) || undefined,
    active: input.active ?? true,
  };
}

function inferColorFamily(key: string, name: string, hasMultiple: boolean): ColorValue['family'] {
  if (hasMultiple) return 'multi';
  const text = `${key} ${name}`.toLocaleLowerCase('fa-IR');
  const terms: Array<[ColorValue['family'], string[]]> = [
    ['black', ['black', 'مشکی', 'سیاه', 'ذغالی']],
    ['white', ['white', 'سفید']],
    ['grey', ['grey', 'gray', 'طوسی', 'خاکستری', 'نقره', 'دودی']],
    ['brown', ['brown', 'قهوه', 'قهوه‌ای', 'خاکی', 'اشتر']],
    ['purple', ['purple', 'بنفش', 'ارغوانی']],
    ['blue', ['blue', 'آبی', 'سرمه', 'نیلی', 'کاربنی']],
    ['green', ['green', 'سبز', 'یشمی', 'زیتونی', 'آبی سبز']],
    ['yellow', ['yellow', 'زرد', 'طلایی', 'خردلی']],
    ['orange', ['orange', 'نارنجی', 'آجری', 'مسی']],
    ['red', ['red', 'قرمز', 'صورتی', 'گلبهی']],
  ];
  return terms.find(([, aliases]) => aliases.some((alias) => text.includes(alias)))?.[0];
}

function normalizeAttributes(attributes: AttributeDef[]): AttributeDef[] {
  return attributes.map((attr) => {
    if (attr.kind !== 'color' || !attr.values) {
      return attr;
    }
    const seen = new Set<string>();
    const values = attr.values.map((value) => {
      const normalized = normalizeColorValue(value);
      const key = normalized.key.toLowerCase();
      if (seen.has(key)) {
        throw new Error(`Duplicate color key detected: ${normalized.key}`);
      }
      seen.add(key);
      return normalized;
    });
    return {
      ...attr,
      enumValues: undefined,
      values,
    };
  });
}

export async function listProductTypes(): Promise<ProductTypeDocument[]> {
  return ProductTypeModel.find().sort({ createdAt: -1 }).exec();
}

export async function getProductType(id: string): Promise<ProductTypeDocument | null> {
  return ProductTypeModel.findById(id).exec();
}

export async function createProductType(payload: unknown): Promise<ProductTypeDocument> {
  const parsed = productTypeInputSchema.parse(payload);
  ensureUniqueAttributeKeys(parsed.attributes);
  const normalized = normalizeAttributes(parsed.attributes);
  const doc = await ProductTypeModel.create({ ...parsed, attributes: normalized });
  await revalidateProductTypeCaches(doc._id.toString());
  return doc;
}

export async function updateProductType(
  id: string,
  payload: unknown,
): Promise<ProductTypeDocument | null> {
  const parsed = productTypeUpdateSchema.parse(payload);
  const update: Record<string, unknown> = { ...parsed };
  if (parsed.attributes) {
    ensureUniqueAttributeKeys(parsed.attributes);
    update.attributes = normalizeAttributes(parsed.attributes);
  }
  const doc = await ProductTypeModel.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  }).exec();
  if (doc) {
    await revalidateProductTypeCaches(doc._id.toString());
  }
  return doc;
}

export async function deleteProductType(id: string): Promise<boolean> {
  const session = await mongoose.startSession();
  let result: ProductTypeDocument | null = null;
  try {
    await session.withTransaction(async () => {
      const products = await ProductModel.exists({ productTypeId: id }).session(session);
      if (products) return;
      result = await ProductTypeModel.findByIdAndDelete(id, { session }).exec();
      if (result && process.env.AI_INTEGRATION_OUTBOX_ENABLED === 'true') {
        const deletedAt = new Date();
        await enqueueIntegrationEvent(
          {
            eventId: `product-type.deleted:${result._id.toString()}:${deletedAt.toISOString()}`,
            eventType: 'product-type.deleted',
            eventVersion: '1.0.0',
            ecosystemId: 'unified-commerce-ecosystem',
            componentId: 'padira-site',
            siteId: currentSiteKey(),
            aggregateType: 'ProductType',
            aggregateId: result._id.toString(),
            correlationId: result._id.toString(),
            occurredAt: deletedAt,
            payload: { name: result.name, deleted: true },
          },
          session,
        );
      }
    });
  } finally {
    await session.endSession();
  }
  const deleted = result as ProductTypeDocument | null;
  if (deleted) {
    await revalidateProductTypeCaches(deleted._id.toString());
  }
  return !!deleted;
}

export function buildValidator(productType: ProductTypeDocument): ProductValidatorResult {
  return buildProductValidator(productType);
}
