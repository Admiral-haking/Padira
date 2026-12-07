#!/usr/bin/env node

import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import mongoose from 'mongoose';

const inputPath = process.argv.find((value, index) => index > 1 && !value.startsWith('--'));
const requestedTypeName =
  process.argv
    .find((value) => value.startsWith('--type-name='))
    ?.slice(12)
    ?.trim() || '';
const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!inputPath)
  throw new Error('Usage: node scripts/import-color-catalog.mjs <file> [--type-name=کفش]');
if (!mongoUri) throw new Error('MONGO_URI or MONGODB_URI is required');

const text = await fs.readFile(inputPath, 'utf8');
const colors = new Map();
const normalizeExistingSwatch = (value) => {
  const raw = String(value ?? '').trim();
  const upper = raw.toUpperCase();
  if (/^#[0-9A-F]{6}$/.test(upper)) return upper;
  if (/^#[0-9A-F]{3}$/.test(upper))
    return `#${upper
      .slice(1)
      .split('')
      .map((c) => c + c)
      .join('')}`;
  let hash = 0;
  for (const char of raw) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `#${(hash >>> 0).toString(16).padStart(6, '0').slice(-6).toUpperCase()}`;
};
const add = (name, hex) => {
  const cleanName = String(name).trim().replace(/\s+/g, ' ');
  const cleanHex = String(hex).toUpperCase();
  if (!cleanName || cleanName.length > 80 || !/^#[0-9A-F]{6}$/.test(cleanHex)) return;
  if (!/[\u0600-\u06FFA-Za-z]/.test(cleanName)) return;
  const key = `${cleanName.toLocaleLowerCase('fa-IR')}|${cleanHex}`;
  colors.set(key, { name: cleanName, swatch: cleanHex });
};

for (const match of text.matchAll(/([^,\n]{1,120}?),\s*(#[0-9a-f]{6})(?=\s|,|$)/gi))
  add(match[1], match[2]);
for (const match of text.matchAll(/([^,\n]{1,80}),\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\b/g)) {
  const channels = match.slice(2).map(Number);
  if (channels.every((channel) => channel >= 0 && channel <= 255)) {
    add(match[1], `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`);
  }
}

await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10_000 });
const collection = mongoose.connection.db.collection('producttypes');
const normalizedTypeName = requestedTypeName.trim().replace(/\s+/g, ' ');
const types = requestedTypeName
  ? await collection.find({ name: normalizedTypeName }).toArray()
  : await collection.find({}, { projection: { name: 1, version: 1, attributes: 1 } }).toArray();
if (!types.length)
  throw new Error(`No product types found${requestedTypeName ? ` for ${normalizedTypeName}` : ''}`);
let attributesUpdated = 0;
let valuesAdded = 0;

for (const type of types) {
  let changed = false;
  const attributes = (type.attributes ?? []).map((attribute) => {
    if (attribute.kind !== 'color') return attribute;
    const values = (Array.isArray(attribute.values) ? attribute.values : []).map((value) => {
      const swatches = (
        Array.isArray(value.swatches) && value.swatches.length ? value.swatches : [value.name]
      ).map(normalizeExistingSwatch);
      if (JSON.stringify(swatches) !== JSON.stringify(value.swatches ?? [])) changed = true;
      return { ...value, swatches };
    });
    const known = new Set(
      values.flatMap((value) =>
        [value.key, value.name, value.rtlName, ...(value.swatches ?? [])]
          .filter(Boolean)
          .map((item) => String(item).trim().toLocaleLowerCase('fa-IR')),
      ),
    );
    for (const color of colors.values()) {
      if (
        known.has(color.name.toLocaleLowerCase('fa-IR')) ||
        known.has(color.swatch.toLocaleLowerCase('fa-IR'))
      )
        continue;
      const digest = crypto
        .createHash('sha1')
        .update(`${color.name}|${color.swatch}`)
        .digest('hex')
        .slice(0, 12);
      values.push({
        key: `color-${digest}`,
        name: color.name,
        rtlName: color.name,
        swatches: [color.swatch],
        active: true,
      });
      known.add(color.name.toLocaleLowerCase('fa-IR'));
      known.add(color.swatch.toLocaleLowerCase('fa-IR'));
      valuesAdded += 1;
      changed = true;
    }
    return changed ? { ...attribute, values } : attribute;
  });
  if (changed) {
    await collection.updateOne(
      { _id: type._id },
      { $set: { attributes, updatedAt: new Date() }, $inc: { version: 1 } },
    );
    attributesUpdated += 1;
  }
  if (!(type.attributes ?? []).some((attribute) => attribute.kind === 'color')) {
    const values = [...colors.values()].map((color) => {
      const digest = crypto
        .createHash('sha1')
        .update(`${color.name}|${color.swatch}`)
        .digest('hex')
        .slice(0, 12);
      valuesAdded += 1;
      return {
        key: `color-${digest}`,
        name: color.name,
        rtlName: color.name,
        swatches: [color.swatch],
        active: true,
      };
    });
    const nextAttributes = [
      ...(type.attributes ?? []),
      {
        key: 'color',
        label: 'رنگ',
        kind: 'color',
        variant: true,
        filterable: true,
        searchable: true,
        values,
      },
    ];
    await collection.updateOne(
      { _id: type._id },
      { $set: { attributes: nextAttributes, updatedAt: new Date() }, $inc: { version: 1 } },
    );
    attributesUpdated += 1;
  }
}

console.log(
  JSON.stringify(
    {
      parsedColors: colors.size,
      targetType: requestedTypeName || 'همه',
      productTypesScanned: types.length,
      productTypesUpdated: attributesUpdated,
      valuesAdded,
    },
    null,
    2,
  ),
);
await mongoose.disconnect();
