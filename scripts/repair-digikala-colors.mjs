#!/usr/bin/env node
import mongoose from 'mongoose';
import crypto from 'node:crypto';

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!mongoUri) throw new Error('MONGO_URI or MONGODB_URI is required');
const apply = process.argv.includes('--apply');
const norm = (value) =>
  String(value ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ');
const candidates = (value) => {
  if (!value || typeof value !== 'object') return [norm(value)];
  return [
    value.key,
    value.name,
    value.rtlName,
    ...(Array.isArray(value.aliases) ? value.aliases : []),
  ]
    .filter(Boolean)
    .map(norm);
};
const englishAliases = new Map([
  ['brown', 'قهوه ای'],
  ['beige', 'کرم'],
  ['black', 'مشکی'],
  ['white', 'سفید'],
  ['red', 'قرمز'],
  ['blue', 'آبی'],
  ['green', 'سبز'],
  ['yellow', 'زرد'],
  ['purple', 'بنفش'],
  ['orange', 'نارنجی'],
  ['gold', 'طلایی'],
  ['silver', 'نقره ای'],
  ['gray', 'طوسی'],
  ['grey', 'طوسی'],
]);
const identity = (value) => {
  const values = candidates(value);
  for (const item of values) {
    if (englishAliases.has(item)) return norm(englishAliases.get(item));
  }
  return values[0] || '';
};
const normalizedAliases = (value) =>
  Array.isArray(value) ? [...new Set(value.map((item) => norm(item)).filter(Boolean))].sort() : [];
const sameColorValue = (left, right) => {
  if (!left || !right) return false;
  return (
    String(left.key ?? '') === String(right.key ?? '') &&
    String(left.name ?? '') === String(right.name ?? '') &&
    String(left.rtlName ?? '') === String(right.rtlName ?? '') &&
    String(left.family ?? '') === String(right.family ?? '') &&
    (left.active !== false) === (right.active !== false) &&
    JSON.stringify((left.swatches ?? []).map((item) => String(item).toUpperCase())) ===
      JSON.stringify((right.swatches ?? []).map((item) => String(item).toUpperCase())) &&
    JSON.stringify(normalizedAliases(left.aliases)) ===
      JSON.stringify(normalizedAliases(right.aliases))
  );
};

await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 });
const db = mongoose.connection.db;
const types = await db.collection('producttypes').find({ 'attributes.kind': 'color' }).toArray();
const maps = new Map();
let duplicateDefinitions = 0;
for (const type of types) {
  const attr = (type.attributes ?? []).find((item) => item.kind === 'color');
  if (!attr) continue;
  const uniqueValues = [];
  const definitionKeys = new Set();
  for (const value of Array.isArray(attr.values) ? attr.values : []) {
    const valueIdentity =
      identity(value) || `${norm(value.name)}|${(value.swatches?.[0] ?? '').toUpperCase()}`;
    if (definitionKeys.has(valueIdentity)) continue;
    definitionKeys.add(valueIdentity);
    uniqueValues.push(value);
  }
  const definitionsDeduped =
    uniqueValues.length !== (Array.isArray(attr.values) ? attr.values.length : 0);
  if (definitionsDeduped) attr.values = uniqueValues;
  const lookup = new Map();
  const seen = new Set();
  for (const color of Array.isArray(attr.values) ? attr.values : []) {
    const colorIdentity =
      identity(color) || `${norm(color.name)}|${(color.swatches?.[0] ?? '').toUpperCase()}`;
    if (seen.has(colorIdentity)) duplicateDefinitions += 1;
    seen.add(colorIdentity);
    for (const key of candidates(color)) lookup.set(key, color);
    for (const swatch of color.swatches ?? []) lookup.set(norm(swatch), color);
  }
  maps.set(String(type._id), {
    key: attr.key,
    lookup,
    type,
    attr,
    pending: [],
    definitionsDeduped,
  });
}

let productsScanned = 0;
let productsUpdated = 0;
let variantsRepaired = 0;
let unmatched = 0;
const unmatchedSamples = new Set();
const cursor = db
  .collection('products')
  .find({ productTypeId: { $in: [...maps.keys()].map((id) => new mongoose.Types.ObjectId(id)) } });
while (await cursor.hasNext()) {
  const product = await cursor.next();
  productsScanned += 1;
  const map = maps.get(String(product.productTypeId));
  if (!map) continue;
  let changed = false;
  const variants = (product.variants ?? []).map((variant) => {
    const entry = (variant.attributeValues ?? []).find(
      (item) => item.key === map.key || item.key === 'color',
    );
    if (!entry) return variant;
    let canonical = candidates(entry.value)
      .map((key) => map.lookup.get(key))
      .find(Boolean);
    if (
      !canonical &&
      entry.value &&
      typeof entry.value === 'object' &&
      Array.isArray(entry.value.swatches) &&
      entry.value.swatches.length > 0 &&
      typeof entry.value.name === 'string'
    ) {
      const source = entry.value;
      const key = /^[a-z0-9-]+$/i.test(String(source.key ?? ''))
        ? String(source.key)
        : `color-${crypto
            .createHash('sha1')
            .update(`${source.name}|${source.swatches.join('|')}`)
            .digest('hex')
            .slice(0, 12)}`;
      canonical = {
        ...source,
        key,
        name: source.name.trim(),
        rtlName: source.rtlName ?? source.name.trim(),
        swatches: source.swatches.map((swatch) => String(swatch).toUpperCase()),
        active: source.active !== false,
      };
      map.lookup.set(norm(canonical.key), canonical);
      map.lookup.set(norm(canonical.name), canonical);
      for (const swatch of canonical.swatches) map.lookup.set(norm(swatch), canonical);
      map.pending.push(canonical);
    }
    if (!canonical) {
      unmatched += 1;
      if (unmatchedSamples.size < 20)
        unmatchedSamples.add(JSON.stringify({ sku: variant.sku, value: entry.value }));
      return variant;
    }
    const nextValue = {
      ...canonical,
      swatches: [...(canonical.swatches ?? [])],
      aliases: canonical.aliases ? [...canonical.aliases] : undefined,
    };
    if (
      entry.key !== map.key ||
      !sameColorValue(entry.value, nextValue) ||
      variant.colorKey !== canonical.key ||
      variant.colorName !== canonical.name ||
      JSON.stringify(variant.colorSwatches ?? []) !== JSON.stringify(nextValue.swatches ?? [])
    ) {
      entry.key = map.key;
      entry.value = nextValue;
      variant.colorKey = canonical.key;
      variant.colorName = canonical.name;
      variant.colorSwatches = [...(canonical.swatches ?? [])];
      variant.colorFamily =
        canonical.family ?? ((canonical.swatches ?? []).length > 1 ? 'multi' : undefined);
      changed = true;
      variantsRepaired += 1;
    }
    return variant;
  });
  if (changed) {
    if (apply) {
      await db
        .collection('products')
        .updateOne({ _id: product._id }, { $set: { variants, updatedAt: new Date() } });
    }
    productsUpdated += 1;
  }
}
for (const map of maps.values()) {
  if (!map.pending.length && !map.definitionsDeduped) continue;
  const values = Array.isArray(map.attr.values) ? [...map.attr.values] : [];
  const known = new Set(
    values.map(
      (value) =>
        identity(value) || `${norm(value.name)}|${(value.swatches?.[0] ?? '').toUpperCase()}`,
    ),
  );
  for (const value of map.pending) {
    const valueIdentity =
      identity(value) || `${norm(value.name)}|${(value.swatches?.[0] ?? '').toUpperCase()}`;
    if (!known.has(valueIdentity)) {
      values.push(value);
      known.add(valueIdentity);
    }
  }
  const attributes = map.type.attributes.map((attribute) =>
    attribute === map.attr ? { ...attribute, values } : attribute,
  );
  if (apply) {
    await db
      .collection('producttypes')
      .updateOne(
        { _id: map.type._id },
        { $set: { attributes, updatedAt: new Date() }, $inc: { version: 1 } },
      );
  }
}
console.log(
  JSON.stringify(
    {
      mode: apply ? 'apply' : 'audit',
      productTypes: maps.size,
      duplicateDefinitions,
      productsScanned,
      productsUpdated: apply ? productsUpdated : 0,
      repairableProducts: productsUpdated,
      variantsRepaired,
      unmatched,
      unmatchedSamples: [...unmatchedSamples].map((item) => JSON.parse(item)),
    },
    null,
    2,
  ),
);
await mongoose.disconnect();
