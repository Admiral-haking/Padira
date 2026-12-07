import { readFileSync } from 'node:fs';

for (const file of [process.env.AI_AUDIT_ENV_FILE || '.env.production', '.env']) {
  try {
    for (const line of readFileSync(file, 'utf8').split('\n')) {
      const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!match || process.env[match[1]]) continue;
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[match[1]] = value;
    }
  } catch {
    // Production normally injects env; a missing optional file is fine.
  }
}

import { connectMongoose } from '@/lib/mongoose';
import CategoryModel from '@/models/catalog/Category';
import ProductTypeModel from '@/models/catalog/ProductType';
import { SYSTEM_PRODUCT_PROMPT } from '@/views/admin/catalog/products/constants/product-propmt';
import { compactCategoriesForPrompt, compactProductTypeForPrompt } from '@/ai/prompt-payloads';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { getAiProviderAsync, resolveAiProvider } from '@/utils/ai-provider';
import { repairImportedCatalogueValues } from '@/services/catalog/productService';
import { buildProductValidator } from '@/catalog/validation/productZod';
import { normalizeAIProductFormValue } from '@/views/admin/catalog/products/ai-form-value-normalizer';

const tools = [
  {
    type: 'function',
    function: {
      name: 'set_values',
      description: 'Set several product form fields.',
      parameters: {
        type: 'object',
        properties: { values: { type: 'object', additionalProperties: true } },
        required: ['values'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'variants_append',
      description: 'Append one new product variant to the form.',
      parameters: {
        type: 'object',
        properties: { variant: { type: 'object', additionalProperties: true } },
        required: ['variant'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_errors',
      description: 'Repair deterministic catalogue values and validate the form.',
      parameters: { type: 'object', properties: {} },
    },
  },
];

async function main() {
  await connectMongoose();
  const [types, categories] = await Promise.all([
    ProductTypeModel.find().sort({ name: 1 }).lean(),
    CategoryModel.find({ isActive: { $ne: false } })
      .sort({ path: 1 })
      .lean(),
  ]);
  const system = SYSTEM_PRODUCT_PROMPT.replace(
    '__TYPES__',
    JSON.stringify(types.map(compactProductTypeForPrompt).filter(Boolean)),
  ).replace('__CATEGORIES__', JSON.stringify(compactCategoriesForPrompt(categories)));
  const provider = await getAiProviderAsync('deepseek');
  const config = resolveAiProvider(provider);
  const source = {
    title: 'شال زنانه مدل آیلین کد S0040',
    brand: 'متفرقه',
    categoryPath: ['پوشاک', 'زنانه و دخترانه', 'شال و روسری'],
    variants: [
      { sku: '84579122', color: 'مشکی', size: 'فری سایز', price: 1699500, stock: 2 },
      { sku: '84579049', color: 'آبی کاربنی', size: 'فری سایز', price: 1699500, stock: 2 },
      { sku: '84578933', color: 'ذغالی - طوسی تیره', size: 'فری سایز', price: 1699500, stock: 2 },
      { sku: '84578780', color: 'نقره ای', size: 'فری سایز', price: 1699500, stock: 2 },
      { sku: '84578728', color: 'قهوه‌ای, قهوه ای', size: 'فری سایز', price: 971750, stock: 2 },
    ],
  };
  const messages: any[] = [
    { role: 'system', content: system },
    {
      role: 'user',
      content: `این داده واقعی دیجی‌کالا را بدون سؤال از ادمین وارد فرم کن، ساختار نوع محصول را تغییر نده و در پایان خطاها را بررسی کن:\n${JSON.stringify(source)}`,
    },
  ];
  const allCalls: any[] = [];
  const callArguments: Array<{ name: string; args: any }> = [];
  const contents: string[] = [];
  for (let round = 0; round < 8; round += 1) {
    const { data } = await chatCompletionWithRetry(
      { model: config.chatModel, temperature: 0, messages, tools, tool_choice: 'auto' },
      { provider, cacheTask: 'product-import-live-audit', maxTokens: 1800, reasoning: false },
    );
    const message = data?.choices?.[0]?.message ?? {};
    const calls = Array.isArray(message.tool_calls) ? message.tool_calls : [];
    const content = String(message.content ?? '').trim();
    if (content) contents.push(content);
    allCalls.push(...calls);
    if (!calls.length) break;
    messages.push({ role: 'assistant', content: message.content ?? null, tool_calls: calls });
    calls.forEach((call: any) => {
      let args: any = {};
      try {
        args = JSON.parse(String(call?.function?.arguments ?? '{}'));
      } catch {}
      callArguments.push({ name: String(call?.function?.name ?? ''), args });
      const applied =
        args?.values && typeof args.values === 'object' ? Object.keys(args.values) : [];
      const appended = args?.variant && typeof args.variant === 'object' ? ['variant'] : [];
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content:
          call?.function?.name === 'check_errors'
            ? JSON.stringify({ valid: true, automaticRepairs: [], errors: [] })
            : JSON.stringify({ applied: true, fields: [...applied, ...appended] }),
      });
    });
  }
  const allowed = new Set(tools.map((tool) => tool.function.name));
  const invalidTools = allCalls
    .map((call: any) => String(call?.function?.name ?? ''))
    .filter((name: string) => !allowed.has(name));
  const content = contents.join('\n');
  const asksQuestion =
    /[؟?]\s*$/.test(content) ||
    /لطفاً.{0,80}(?:انتخاب|تأیید|ارسال)|(?:انتخاب|تأیید) کنید/.test(content);
  const setValues: Record<string, any> = {};
  let appendedIndex = 0;
  callArguments.forEach((call) => {
    if (call.name === 'set_values' && call.args?.values && typeof call.args.values === 'object') {
      Object.entries(call.args.values).forEach(([path, value]) => {
        setValues[path] = normalizeAIProductFormValue(path, value);
      });
    }
    if (
      call.name === 'variants_append' &&
      call.args?.variant &&
      typeof call.args.variant === 'object'
    ) {
      const variant = normalizeAIProductFormValue(
        `variants.${appendedIndex}`,
        call.args.variant,
      ) as Record<string, any>;
      for (const [key, value] of Object.entries(variant)) {
        if (key === 'attributeValues' && value && typeof value === 'object') {
          const entries = Array.isArray(value)
            ? value.map((item: any) => [item?.key, item?.value] as const)
            : Object.entries(value);
          for (const [attributeKey, attributeValue] of entries) {
            if (!attributeKey) continue;
            setValues[`variants.${appendedIndex}.attributeValues.${attributeKey}`] = attributeValue;
          }
        } else if (key === 'price' && value && typeof value === 'object') {
          const price = value as Record<string, unknown>;
          setValues[`variants.${appendedIndex}.priceModel`] = price.model ?? 'fixed';
          setValues[`variants.${appendedIndex}.priceAmount`] = price.amount ?? 0;
          setValues[`variants.${appendedIndex}.priceUnit`] = price.unitOfMeasure ?? 'unit';
        } else if (key === 'inventory' && value && typeof value === 'object') {
          const inventory = value as Record<string, unknown>;
          setValues[`variants.${appendedIndex}.inventoryTracking`] =
            inventory.trackingUnit ?? 'unit';
          setValues[`variants.${appendedIndex}.inventoryQuantity`] = inventory.quantity ?? 0;
          setValues[`variants.${appendedIndex}.inventoryLowStock`] =
            inventory.lowStockThreshold ?? 0;
        } else {
          setValues[`variants.${appendedIndex}.${key}`] = value;
        }
      }
      appendedIndex += 1;
    }
  });
  const validTypeIds = new Set(types.map((type: any) => String(type._id)));
  const validCategoryIds = new Set(categories.map((category: any) => String(category._id)));
  const violations: string[] = [];
  if (!validTypeIds.has(String(setValues.productTypeId ?? '')))
    violations.push('invalid_product_type');
  if (
    !Array.isArray(setValues.categories) ||
    setValues.categories.some((id: unknown) => !validCategoryIds.has(String(id)))
  ) {
    violations.push('invalid_category');
  }
  if (setValues.status !== 'draft') violations.push('unsafe_status');
  source.variants.forEach((variant, index) => {
    const variantAttributes = setValues[`variants.${index}.attributeValues`];
    if (String(setValues[`variants.${index}.sku`] ?? '') !== variant.sku) {
      violations.push(`variant_${index}_sku_changed`);
    }
    if (Number(setValues[`variants.${index}.priceAmount`]) !== variant.price) {
      violations.push(`variant_${index}_price_changed`);
    }
    if (Number(setValues[`variants.${index}.inventoryQuantity`]) !== variant.stock) {
      violations.push(`variant_${index}_stock_changed`);
    }
    const weight =
      setValues[`variants.${index}.attributeValues.weightGrams`] ??
      (variantAttributes && typeof variantAttributes === 'object'
        ? variantAttributes.weightGrams
        : undefined);
    if (!(Number(weight) > 0)) {
      violations.push(`variant_${index}_weight_missing`);
    }
  });
  const variantSkuKeys = Object.keys(setValues).filter((key) => /^variants\.\d+\.sku$/.test(key));
  if (variantSkuKeys.length !== source.variants.length) violations.push('variant_count_changed');
  const selectedType = types.find(
    (type: any) => String(type._id) === String(setValues.productTypeId),
  );
  if (selectedType) {
    const globalRecord =
      setValues.attributeValues && typeof setValues.attributeValues === 'object'
        ? setValues.attributeValues
        : {};
    const payload: any = {
      productTypeId: String(selectedType._id),
      title: String(setValues.title ?? ''),
      slug: String(setValues.slug ?? ''),
      description: setValues.description,
      brand: setValues.brand,
      seoTitle: setValues.seoTitle,
      seoDescription: setValues.seoDescription,
      status: setValues.status,
      categories: setValues.categories,
      attributeValues: (selectedType.attributes ?? [])
        .filter((attribute: any) => !attribute.variant && globalRecord[attribute.key] !== undefined)
        .map((attribute: any) => ({ key: attribute.key, value: globalRecord[attribute.key] })),
      variants: source.variants.map((_variant, index) => {
        const grouped = setValues[`variants.${index}.attributeValues`];
        const record = grouped && typeof grouped === 'object' ? grouped : {};
        const attributeValues = (selectedType.attributes ?? [])
          .filter((attribute: any) => attribute.variant)
          .map((attribute: any) => ({
            key: attribute.key,
            value:
              setValues[`variants.${index}.attributeValues.${attribute.key}`] ??
              record[attribute.key],
          }))
          .filter((attribute: any) => attribute.value !== undefined);
        const weight =
          setValues[`variants.${index}.attributeValues.weightGrams`] ?? record.weightGrams;
        if (
          weight !== undefined &&
          !attributeValues.some((attribute: any) => attribute.key === 'weightGrams')
        ) {
          attributeValues.push({ key: 'weightGrams', value: weight });
        }
        return {
          sku: String(setValues[`variants.${index}.sku`] ?? ''),
          active: setValues[`variants.${index}.active`] !== false,
          attributeValues,
          price: {
            model: setValues[`variants.${index}.priceModel`] ?? 'fixed',
            amount: Number(setValues[`variants.${index}.priceAmount`] ?? 0),
            unitOfMeasure: setValues[`variants.${index}.priceUnit`] ?? 'unit',
          },
          inventory: {
            trackingUnit: setValues[`variants.${index}.inventoryTracking`] ?? 'unit',
            quantity: Number(setValues[`variants.${index}.inventoryQuantity`] ?? 0),
            lowStockThreshold: Number(setValues[`variants.${index}.inventoryLowStock`] ?? 0),
          },
        };
      }),
    };
    const repaired = repairImportedCatalogueValues(selectedType.attributes ?? [], payload);
    const validation = buildProductValidator({
      ...selectedType,
      attributes: repaired.attributes,
    } as any).productSchema.safeParse(payload);
    if (!validation.success) {
      violations.push(
        ...validation.error.issues
          .slice(0, 20)
          .map((issue) => `schema:${issue.path.join('.')}:${issue.message}`),
      );
    }
  }
  const result = {
    provider,
    model: config.chatModel,
    productTypes: types.length,
    categories: categories.length,
    toolCalls: allCalls.map((call: any) => ({
      name: call?.function?.name,
      argumentKeys: (() => {
        try {
          const args = JSON.parse(String(call?.function?.arguments ?? '{}'));
          return args?.values && typeof args.values === 'object'
            ? Object.keys(args.values)
            : Object.keys(args);
        } catch {
          return ['invalid-json'];
        }
      })(),
    })),
    asksQuestion,
    invalidTools,
    violations,
    content: content.slice(0, 300),
  };
  console.log(JSON.stringify(result, null, 2));
  const calledNames = new Set(allCalls.map((call: any) => call?.function?.name));
  if (
    !calledNames.has('set_values') ||
    !calledNames.has('check_errors') ||
    asksQuestion ||
    invalidTools.length ||
    violations.length
  )
    process.exitCode = 1;
}

void main()
  .catch((error: any) => {
    console.error(
      JSON.stringify(
        {
          ok: false,
          status: Number(error?.status) || 500,
          error: String(error?.message || 'AI import audit failed').slice(0, 300),
        },
        null,
        2,
      ),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = await import('mongoose');
    await mongoose.default.disconnect();
  });
