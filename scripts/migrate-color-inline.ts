#!/usr/bin/env ts-node

import mongoose from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import ProductTypeModel, {
  type AttributeDef,
  type ColorFamily,
  type ColorValue,
} from '@/models/catalog/ProductType';
import { connectMongoose } from '@/lib/mongoose';

interface Summary {
  productTypesScanned: number;
  productTypesUpdated: number;
  productsScanned: number;
  productsUpdated: number;
  failures: Array<{ productId: string; reason: string }>;
}

const DEFAULT_SWATCH = '#CCCCCC';

const COLOR_PRESETS: Record<string, { swatches: string[]; family: ColorFamily }> = {
  red: { swatches: ['#D32F2F'], family: 'red' },
  blue: { swatches: ['#1976D2'], family: 'blue' },
  green: { swatches: ['#388E3C'], family: 'green' },
  yellow: { swatches: ['#FBC02D'], family: 'yellow' },
  orange: { swatches: ['#F57C00'], family: 'orange' },
  purple: { swatches: ['#7B1FA2'], family: 'purple' },
  brown: { swatches: ['#6D4C41'], family: 'brown' },
  black: { swatches: ['#212121'], family: 'black' },
  white: { swatches: ['#FFFFFF'], family: 'white' },
  grey: { swatches: ['#9E9E9E'], family: 'grey' },
  cyan: { swatches: ['#0097A7'], family: 'blue' },
  magenta: { swatches: ['#C2185B'], family: 'purple' },
};

function slugifyColorName(input: string, index: number, used: Set<string>): string {
  const base = slugCandidate(input);

  let candidate = base || `color-${index + 1}`;
  let counter = 1;
  while (used.has(candidate)) {
    candidate = base ? `${base}-${counter}` : `color-${index + 1 + counter}`;
    counter += 1;
  }
  used.add(candidate);
  return candidate;
}

function slugCandidate(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function buildColorValue(raw: string, index: number, used: Set<string>): ColorValue {
  const slug = slugifyColorName(raw, index, used);
  const preset = COLOR_PRESETS[slug] ?? COLOR_PRESETS[raw.trim().toLowerCase()];
  const swatches = preset?.swatches ?? [DEFAULT_SWATCH];
  const family = preset?.family ?? (swatches.length > 1 ? 'multi' : undefined);

  return {
    key: slug,
    name: raw.trim(),
    swatches: swatches.map((swatch) => swatch.toUpperCase()),
    family,
    aliases: undefined,
    rtlName: undefined,
    active: true,
  };
}

function ensureColorAttribute(attr: AttributeDef): attr is AttributeDef & { values: ColorValue[] } {
  return attr.kind === 'color' && Array.isArray(attr.values) && attr.values.length > 0;
}

function canonicalizeColorValue(
  value: unknown,
  lookup: Map<string, ColorValue>,
  attributeKey: string,
  variantSku: string,
): ColorValue | null {
  if (value === undefined || value === null) {
    return null;
  }

  const extractKey = (input: unknown): string | null => {
    if (typeof input === 'string') {
      const trimmed = input.trim();
      if (trimmed) return trimmed.toLowerCase();
      return null;
    }
    if (
      typeof input === 'object' &&
      input !== null &&
      'key' in (input as Record<string, unknown>)
    ) {
      const key = (input as { key?: string }).key;
      return typeof key === 'string' ? key.trim().toLowerCase() : null;
    }
    return null;
  };

  const keyCandidate = extractKey(value);
  if (!keyCandidate) {
    throw new Error(`Variant ${variantSku}: invalid color value for attribute ${attributeKey}`);
  }

  let canonical = lookup.get(keyCandidate);
  if (!canonical) {
    canonical = lookup.get(slugCandidate(keyCandidate));
  }
  if (!canonical) {
    throw new Error(
      `Variant ${variantSku}: unable to map color key "${keyCandidate}" for attribute ${attributeKey}`,
    );
  }
  if (canonical.active === false) {
    throw new Error(`Variant ${variantSku}: color ${canonical.key} is inactive`);
  }
  return canonical;
}

function toComparableArray(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item))
      .filter(Boolean)
      .sort();
  }
  return [String(value)].filter(Boolean);
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((value, index) => value === b[index]);
}

async function migrate(): Promise<void> {
  await connectMongoose();

  const summary: Summary = {
    productTypesScanned: 0,
    productTypesUpdated: 0,
    productsScanned: 0,
    productsUpdated: 0,
    failures: [],
  };

  const productTypes = await ProductTypeModel.find().exec();
  for (const productType of productTypes) {
    summary.productTypesScanned += 1;

    const colorAttributeIndex = productType.attributes.findIndex(
      (attr) => attr.kind === 'enum' && attr.key === 'color' && Array.isArray(attr.enumValues),
    );

    if (colorAttributeIndex === -1) {
      continue;
    }

    const attribute = productType.attributes[colorAttributeIndex] as AttributeDef & {
      enumValues?: string[];
      values?: ColorValue[];
    };
    const enumValues = attribute.enumValues ?? [];
    if (enumValues.length === 0) {
      continue;
    }

    const usedKeys = new Set<string>();
    const colorValues = enumValues.map((enumValue, index) =>
      buildColorValue(enumValue, index, usedKeys),
    );

    attribute.kind = 'color';
    attribute.values = colorValues;
    delete attribute.enumValues;

    productType.markModified('attributes');
    await productType.save();
    summary.productTypesUpdated += 1;

    const colorLookup = new Map<string, ColorValue>();
    colorValues.forEach((color) => {
      colorLookup.set(color.key.toLowerCase(), color);
      colorLookup.set(color.name.trim().toLowerCase(), color);
      const nameSlug = slugCandidate(color.name);
      if (nameSlug) {
        colorLookup.set(nameSlug, color);
      }
      if (Array.isArray(color.aliases)) {
        color.aliases.forEach((alias: string) => {
          const trimmed = alias.trim().toLowerCase();
          if (trimmed) {
            colorLookup.set(trimmed, color);
          }
          const aliasSlug = slugCandidate(alias);
          if (aliasSlug) {
            colorLookup.set(aliasSlug, color);
          }
        });
      }
    });

    const cursor = ProductModel.find({ productTypeId: productType._id }).cursor();

    for await (const product of cursor) {
      summary.productsScanned += 1;
      let productModified = false;

      const variants = product.variants ?? [];
      const colorKeys = new Set<string>();
      const colorFamilies = new Set<string>();

      variants.forEach((variant) => {
        const attributeEntry = variant.attributeValues?.find((attr) => attr.key === attribute.key);
        if (!attributeEntry) {
          return;
        }
        const original = attributeEntry.value;
        if (
          typeof original === 'object' &&
          original !== null &&
          'swatches' in (original as Record<string, unknown>)
        ) {
          const colorObject = original as Partial<ColorValue>;
          const key = typeof colorObject.key === 'string' ? colorObject.key : undefined;
          if (key) {
            colorKeys.add(key);
            if (!variant.colorKey) {
              variant.colorKey = key;
              productModified = true;
            }
          }
          const name = typeof colorObject.name === 'string' ? colorObject.name : undefined;
          if (name && !variant.colorName) {
            variant.colorName = name;
            productModified = true;
          }
          const swatches = Array.isArray(colorObject.swatches)
            ? colorObject.swatches.map((swatch) => swatch.toUpperCase())
            : undefined;
          if (swatches && swatches.length > 0) {
            if (!variant.colorSwatches || variant.colorSwatches.length !== swatches.length) {
              variant.colorSwatches = swatches;
              productModified = true;
            }
          }
          const familyValue =
            colorObject.family ?? (swatches && swatches.length > 1 ? 'multi' : undefined);
          if (familyValue) {
            colorFamilies.add(familyValue);
            if (!variant.colorFamily) {
              variant.colorFamily = familyValue;
              productModified = true;
            }
          }
          if (variant.colorFamily) {
            colorFamilies.add(variant.colorFamily);
          }
          if (variant.colorKey) {
            colorKeys.add(variant.colorKey);
          }
          return;
        }

        try {
          const canonical = canonicalizeColorValue(
            original,
            colorLookup,
            attribute.key,
            variant.sku,
          );
          if (!canonical) {
            return;
          }
          attributeEntry.value = {
            ...canonical,
            swatches: [...canonical.swatches],
            aliases: canonical.aliases ? [...canonical.aliases] : undefined,
          };
          variant.colorKey = canonical.key;
          variant.colorName = canonical.name;
          variant.colorSwatches = [...canonical.swatches];
          variant.colorFamily =
            canonical.family ?? (canonical.swatches.length > 1 ? 'multi' : undefined);
          colorKeys.add(canonical.key);
          if (variant.colorFamily) {
            colorFamilies.add(variant.colorFamily);
          }
          productModified = true;
        } catch (error) {
          summary.failures.push({
            productId: product._id.toString(),
            reason: (error as Error).message,
          });
        }
      });

      const attrsObject: Record<string, unknown> =
        product.attrs instanceof Map
          ? Object.fromEntries(product.attrs.entries())
          : { ...(product.attrs as Record<string, unknown>) };

      const sortedKeys = Array.from(colorKeys).sort();
      const sortedFamilies = Array.from(colorFamilies).sort();

      const existingKeys = toComparableArray(attrsObject[attribute.key]);
      const existingFamilies = toComparableArray(attrsObject[`${attribute.key}Family`]);

      if (sortedKeys.length > 0) {
        attrsObject[attribute.key] = sortedKeys;
      } else if (attribute.key in attrsObject) {
        delete attrsObject[attribute.key];
      }

      if (sortedFamilies.length > 0) {
        attrsObject[`${attribute.key}Family`] = sortedFamilies;
      } else if (`${attribute.key}Family` in attrsObject) {
        delete attrsObject[`${attribute.key}Family`];
      }

      const attrsChanged =
        !arraysEqual(existingKeys, sortedKeys) || !arraysEqual(existingFamilies, sortedFamilies);

      if (!productModified && !attrsChanged) {
        continue;
      }

      product.set('attrs', attrsObject);
      if (productModified) {
        product.markModified('variants');
      }
      if (attrsChanged) {
        product.markModified('attrs');
      }
      await product.save();
      summary.productsUpdated += 1;
    }
  }

  await mongoose.connection.close();

  console.log('Migration summary:');
  console.log(`  Product types scanned: ${summary.productTypesScanned}`);
  console.log(`  Product types updated: ${summary.productTypesUpdated}`);
  console.log(`  Products scanned: ${summary.productsScanned}`);
  console.log(`  Products updated: ${summary.productsUpdated}`);
  if (summary.failures.length > 0) {
    console.log('  Failures:');
    summary.failures.forEach((failure) => {
      console.log(`    - Product ${failure.productId}: ${failure.reason}`);
    });
  }
}

migrate()
  .then(() => {
    console.log('Done');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed', error);
    process.exit(1);
  });
