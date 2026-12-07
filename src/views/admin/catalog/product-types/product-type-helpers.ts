import { axiosRequest } from '@/utils/axios-request';
import { z } from 'zod';
import type { AttributeKind, ColorFamily } from '@/business/model-access/catalog/ProductType';
import { COLOR_FAMILY_VALUES, normalizeColorFamily } from '@/catalog/color-family';

export const ATTRIBUTE_KIND_VALUES = [
  'text',
  'number',
  'boolean',
  'enum',
  'multi-enum',
  'json',
  'color',
] as const satisfies AttributeKind[];

export const ATTRIBUTE_KIND_LABEL: Record<AttributeKind, string> = {
  text: 'متن',
  number: 'عدد',
  boolean: 'بلی/خیر',
  enum: 'لیست انتخابی',
  'multi-enum': 'لیست چندانتخابی',
  json: 'JSON',
  color: 'رنگ',
};

export const COLOR_FAMILY_OPTIONS: Array<{ value: ColorFamily | ''; label: string }> = [
  { value: '', label: 'نامشخص' },
  { value: 'red', label: 'قرمز' },
  { value: 'orange', label: 'نارنجی' },
  { value: 'yellow', label: 'زرد' },
  { value: 'green', label: 'سبز' },
  { value: 'blue', label: 'آبی' },
  { value: 'purple', label: 'بنفش' },
  { value: 'brown', label: 'قهوه‌ای' },
  { value: 'black', label: 'مشکی' },
  { value: 'white', label: 'سفید' },
  { value: 'grey', label: 'طوسی' },
  { value: 'multi', label: 'چند رنگ' },
];

export const ATTRIBUTE_KIND_SET = new Set<AttributeKind>(ATTRIBUTE_KIND_VALUES);
export const COLOR_FAMILY_SET = new Set<ColorFamily>(COLOR_FAMILY_VALUES);

export type AttributeFormValue = {
  key: string;
  label: string;
  kind: AttributeKind;
  required: boolean;
  variant: boolean;
  filterable: boolean;
  searchable: boolean;
  enumValuesText: string;
  min: string;
  max: string;
  regex: string;
  unit: string;
  colorValues: ColorValueFormValue[];
};

export type ColorSwatchFormValue = {
  value: string;
};

export type ColorValueFormValue = {
  key: string;
  name: string;
  swatches: ColorSwatchFormValue[];
  family: ColorFamily | '';
  rtlName: string;
  aliases: string;
  active: boolean;
};

export type ProductTypeFormValues = {
  name: string;
  version: string;
  attributes: AttributeFormValue[];
};

export type ProductTypeDTO = {
  _id?: string;
  name?: string;
  version?: number;
  attributes?: Array<{
    key: string;
    label: string;
    kind: AttributeKind;
    required?: boolean;
    variant?: boolean;
    filterable?: boolean;
    searchable?: boolean;
    enumValues?: string[];
    min?: number;
    max?: number;
    regex?: string;
    unit?: string;
    values?: Array<{
      key: string;
      name: string;
      swatches: string[];
      family?: ColorFamily;
      rtlName?: string;
      aliases?: string[];
      active?: boolean;
    }>;
  }>;
};

export type ProductTypeApiResponse = {
  productType?: Record<string, unknown> | null;
};

export async function fetcher<T>(url: string): Promise<T> {
  const response = await axiosRequest(url, { credentials: 'include' });
  if (!response.ok) {
    const message = (await response.text().catch(() => '')) || response.statusText;
    throw new Error(message || 'Failed to load product type');
  }
  return (await response.json()) as T;
}

export function normalizeColorValueResponse(input: unknown): {
  key: string;
  name: string;
  swatches: string[];
  family?: ColorFamily;
  rtlName?: string;
  aliases?: string[];
  active?: boolean;
} | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const value = input as Record<string, unknown>;
  const key = typeof value.key === 'string' ? value.key : '';
  const name = typeof value.name === 'string' ? value.name : '';
  const swatches = Array.isArray(value.swatches)
    ? (value.swatches as unknown[])
        .map((swatch) => String(swatch).trim())
        .filter((swatch) => swatch.length > 0)
    : [];
  if (!key || !name || swatches.length === 0) {
    return null;
  }
  const familyValue = normalizeColorFamily(value.family);
  const family =
    typeof familyValue === 'string' && COLOR_FAMILY_SET.has(familyValue as ColorFamily)
      ? (familyValue as ColorFamily)
      : undefined;
  const aliases = Array.isArray(value.aliases)
    ? (value.aliases as unknown[])
        .map((alias) => String(alias).trim())
        .filter((alias) => alias.length > 0)
    : undefined;
  return {
    key,
    name,
    swatches,
    family,
    rtlName:
      typeof value.rtlName === 'string' && value.rtlName.trim().length > 0
        ? value.rtlName.trim()
        : undefined,
    aliases,
    active: value.active === undefined ? true : Boolean(value.active),
  };
}

export function normalizeAttributeResponse(input: unknown): ProductTypeDTO['attributes'][] | null {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const attribute = input as Record<string, unknown>;
  const key = typeof attribute.key === 'string' ? attribute.key : '';
  const label = typeof attribute.label === 'string' ? attribute.label : '';
  const rawKind = typeof attribute.kind === 'string' ? (attribute.kind as AttributeKind) : 'text';
  const kind = ATTRIBUTE_KIND_SET.has(rawKind) ? rawKind : 'text';
  if (!key || !label) {
    return null;
  }

  const enumValues = Array.isArray(attribute.enumValues)
    ? (attribute.enumValues as unknown[])
        .map((value) => String(value).trim())
        .filter((value) => value.length > 0)
    : undefined;

  const values = Array.isArray(attribute.values)
    ? (attribute.values as unknown[])
        .map(normalizeColorValueResponse)
        .filter(
          (value): value is NonNullable<ReturnType<typeof normalizeColorValueResponse>> =>
            value !== null,
        )
    : undefined;

  return {
    key,
    label,
    kind,
    required: attribute.required === undefined ? undefined : Boolean(attribute.required),
    variant: attribute.variant === undefined ? undefined : Boolean(attribute.variant),
    filterable: attribute.filterable === undefined ? undefined : Boolean(attribute.filterable),
    searchable: attribute.searchable === undefined ? undefined : Boolean(attribute.searchable),
    enumValues,
    min: typeof attribute.min === 'number' ? attribute.min : undefined,
    max: typeof attribute.max === 'number' ? attribute.max : undefined,
    regex: typeof attribute.regex === 'string' ? attribute.regex : undefined,
    unit: typeof attribute.unit === 'string' ? attribute.unit : undefined,
    values,
  } as any;
}

export function normalizeProductTypeResponse(
  input: Record<string, unknown> | null | undefined,
): ProductTypeDTO | null {
  if (!input) {
    return null;
  }

  const attributes: any[] = Array.isArray(input.attributes)
    ? (input.attributes as unknown[])
        .map(normalizeAttributeResponse)
        .filter(
          (attribute): attribute is NonNullable<ReturnType<typeof normalizeAttributeResponse>> =>
            attribute !== null,
        )
    : [];

  return {
    _id:
      typeof input._id === 'string'
        ? input._id
        : typeof input.id === 'string'
          ? input.id
          : undefined,
    name: typeof input.name === 'string' ? input.name : undefined,
    version: typeof input.version === 'number' ? input.version : undefined,
    attributes,
  };
}

export const colorSwatchSchema = z
  .object({
    value: z
      .string()
      .trim()
      .min(1, 'کد رنگ الزامی است')
      .regex(/^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/, 'کد رنگ باید در قالب هگز باشد'),
  })
  .superRefine((swatch, ctx) => {
    if (!swatch.value.startsWith('#')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'کد رنگ باید با # شروع شود',
        path: ['value'],
      });
    }
  });

export const colorValueFormSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1, 'شناسه رنگ الزامی است')
      .max(100, 'حداکثر ۱۰۰ کاراکتر')
      .regex(/^[a-z0-9-]+$/, 'شناسه فقط شامل حروف کوچک، اعداد و خط تیره باشد'),
    name: z.string().trim().min(1, 'نام رنگ الزامی است').max(200, 'حداکثر ۲۰۰ کاراکتر'),
    swatches: z
      .array(colorSwatchSchema)
      .min(1, 'حداقل یک کد رنگ لازم است')
      .max(6, 'حداکثر ۶ کد رنگ پشتیبانی می‌شود'),
    family: z.preprocess(
      (value) => {
        const normalized = normalizeColorFamily(value);
        return normalized === undefined ? value : normalized;
      },
      z.enum(COLOR_FAMILY_VALUES).optional().or(z.literal('')),
    ),
    rtlName: z.string().trim().max(200).optional().default(''),
    aliases: z.string().trim().max(500).optional().default(''),
    active: z.boolean().optional().default(true),
  })
  .superRefine((color, ctx) => {
    const uniqueSwatches = new Set(color.swatches.map((swatch) => swatch.value.toLowerCase()));
    if (uniqueSwatches.size !== color.swatches.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'کدهای رنگ تکراری مجاز نیست',
        path: ['swatches'],
      });
    }
  });

export const attributeSchema = z
  .object({
    key: z
      .string()
      .trim()
      .min(1, 'شناسه ویژگی الزامی است')
      .max(100, 'شناسه ویژگی حداکثر باید ۱۰۰ کاراکتر باشد')
      .regex(/^[a-zA-Z0-9_]+$/, 'شناسه فقط باید شامل حروف انگلیسی، اعداد و آندرلاین باشد'),
    label: z
      .string()
      .trim()
      .min(1, 'برچسب ویژگی الزامی است')
      .max(200, 'برچسب ویژگی حداکثر باید ۲۰۰ کاراکتر باشد'),
    kind: z.enum(ATTRIBUTE_KIND_VALUES),
    required: z.boolean().optional(),
    variant: z.boolean().optional(),
    filterable: z.boolean().optional(),
    searchable: z.boolean().optional(),
    enumValuesText: z.string().optional(),
    min: z.string().optional(),
    max: z.string().optional(),
    regex: z.string().optional(),
    unit: z.string().optional(),
    colorValues: z.array(colorValueFormSchema).optional().default([]),
  })
  .superRefine((attr, ctx) => {
    const isEnum = attr.kind === 'enum' || attr.kind === 'multi-enum';
    const enumValues = (attr.enumValuesText ?? '')
      .split('\n')
      .map((v) => v.trim())
      .filter(Boolean);
    if (isEnum && enumValues.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'برای ویژگی‌های لیستی حداقل یک گزینه لازم است',
        path: ['enumValuesText'],
      });
    }

    const min = (attr.min ?? '').trim();
    const max = (attr.max ?? '').trim();

    if (min && Number.isNaN(Number(min))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'حداقل باید عددی باشد',
        path: ['min'],
      });
    }

    if (max && Number.isNaN(Number(max))) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'حداکثر باید عددی باشد',
        path: ['max'],
      });
    }

    if (
      min &&
      max &&
      !Number.isNaN(Number(min)) &&
      !Number.isNaN(Number(max)) &&
      Number(min) > Number(max)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'حداقل نمی‌تواند از حداکثر بیشتر باشد',
        path: ['min'],
      });
    }

    if (attr.kind === 'color') {
      const colorValues = attr.colorValues ?? [];
      if (colorValues.length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'حداقل یک رنگ باید تعریف شود',
          path: ['colorValues'],
        });
      }
      const seen = new Set<string>();
      colorValues.forEach((color, index) => {
        const key = color.key.trim().toLowerCase();
        if (seen.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'شناسه رنگ تکراری است',
            path: ['colorValues', index, 'key'],
          });
        }
        seen.add(key);
      });
    }
  });

export const productTypeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'نام نوع محصول الزامی است')
    .max(200, 'نام باید حداکثر ۲۰۰ کاراکتر باشد'),
  version: z
    .string()
    .optional()
    .superRefine((val, ctx) => {
      const raw = (val ?? '').trim();
      if (!raw) return;
      if (!/^\d+$/.test(raw)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'نسخه باید عدد صحیح مثبت باشد',
          path: [],
        });
      }
    }),
  attributes: z.array(attributeSchema),
});

export function buildDefaultValues(productType?: ProductTypeDTO | null): ProductTypeFormValues {
  return {
    name: productType?.name ?? '',
    version: productType?.version != null ? String(productType.version) : '',
    attributes: (productType?.attributes ?? []).map((attr) => ({
      key: attr.key ?? '',
      label: attr.label ?? '',
      kind: attr.kind ?? 'text',
      required: Boolean(attr.required),
      variant: Boolean(attr.variant),
      filterable: Boolean(attr.filterable),
      searchable: Boolean(attr.searchable),
      enumValuesText: (attr.enumValues ?? []).join('\n'),
      min: attr.min != null ? String(attr.min) : '',
      max: attr.max != null ? String(attr.max) : '',
      regex: attr.regex ?? '',
      unit: attr.unit ?? '',
      colorValues:
        attr.kind === 'color'
          ? (attr.values ?? []).map((value) => ({
              key: value.key ?? '',
              name: value.name ?? '',
              swatches: (value.swatches ?? ['#FFFFFF']).map((swatch) => ({ value: swatch })),
              family: value.family ?? '',
              rtlName: value.rtlName ?? '',
              aliases: (value.aliases ?? []).join('\n'),
              active: value.active ?? true,
            }))
          : [],
    })),
  };
}

export function createEmptyAttribute(kind?: AttributeKind): AttributeFormValue {
  return {
    key: '',
    label: '',
    kind: kind || 'text',
    required: false,
    variant: false,
    filterable: false,
    searchable: false,
    enumValuesText: '',
    min: '',
    max: '',
    regex: '',
    unit: '',
    colorValues: [],
  };
}

export function createEmptyColorValue(): ColorValueFormValue {
  return {
    key: '',
    name: '',
    swatches: [{ value: '#FFFFFF' }],
    family: '',
    rtlName: '',
    aliases: '',
    active: true,
  };
}
