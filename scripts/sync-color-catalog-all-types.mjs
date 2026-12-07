#!/usr/bin/env node
import mongoose from 'mongoose';
import crypto from 'node:crypto';

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!mongoUri) throw new Error('MONGO_URI or MONGODB_URI is required');

const norm = (value) =>
  String(value ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ');

function swatch(value) {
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
}

function keyFor(value) {
  const key = String(value?.key ?? '')
    .trim()
    .toLowerCase();
  if (/^[a-z0-9-]+$/.test(key)) return key;
  return `color-${crypto
    .createHash('sha1')
    .update(`${value?.name ?? ''}|${value?.swatches?.join('|') ?? ''}`)
    .digest('hex')
    .slice(0, 12)}`;
}

await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
const collection = mongoose.connection.db.collection('producttypes');
const types = await collection
  .find({}, { projection: { name: 1, version: 1, attributes: 1 } })
  .toArray();
const catalog = new Map();

for (const type of types) {
  const attr = (type.attributes ?? []).find((item) => item.kind === 'color');
  for (const value of attr?.values ?? []) {
    const name = String(value.name ?? value.rtlName ?? value.key ?? '').trim();
    if (!name) continue;
    const normalized = {
      key: keyFor(value),
      name,
      rtlName: String(value.rtlName ?? name).trim() || name,
      swatches: (Array.isArray(value.swatches) && value.swatches.length
        ? value.swatches
        : [name]
      ).map(swatch),
      ...(value.family ? { family: value.family } : {}),
      ...(Array.isArray(value.aliases) && value.aliases.length ? { aliases: value.aliases } : {}),
      active: value.active !== false,
    };
    const identity = norm(normalized.name);
    if (!catalog.has(identity)) catalog.set(identity, normalized);
  }
}

let updated = 0;
let added = 0;
let repaired = 0;
for (const type of types) {
  const attributes = Array.isArray(type.attributes)
    ? type.attributes.map((item) => ({ ...item }))
    : [];
  const index = attributes.findIndex((item) => item.kind === 'color');
  const attr =
    index >= 0
      ? {
          ...attributes[index],
          values: Array.isArray(attributes[index].values) ? attributes[index].values : [],
        }
      : {
          key: 'color',
          label: 'رنگ',
          kind: 'color',
          variant: true,
          filterable: true,
          searchable: true,
          values: [],
        };
  const values = [];
  const seen = new Set();
  for (const value of attr.values) {
    const name = String(value.name ?? value.rtlName ?? value.key ?? '').trim();
    if (!name) continue;
    const normalized = {
      ...value,
      key: keyFor(value),
      name,
      rtlName: String(value.rtlName ?? name).trim() || name,
      swatches: (Array.isArray(value.swatches) && value.swatches.length
        ? value.swatches
        : [name]
      ).map(swatch),
      active: value.active !== false,
    };
    const identity = norm(normalized.name);
    if (seen.has(identity)) {
      repaired++;
      continue;
    }
    seen.add(identity);
    values.push(normalized);
  }
  for (const [identity, value] of catalog) {
    if (seen.has(identity)) continue;
    values.push({ ...value, swatches: [...value.swatches] });
    seen.add(identity);
    added++;
  }
  attr.values = values;
  if (index >= 0) attributes[index] = attr;
  else attributes.push(attr);
  const before = JSON.stringify(type.attributes ?? []);
  if (before !== JSON.stringify(attributes)) {
    await collection.updateOne(
      { _id: type._id },
      { $set: { attributes, updatedAt: new Date() }, $inc: { version: 1 } },
    );
    updated++;
  }
}
console.log(
  JSON.stringify(
    { productTypes: types.length, catalogColors: catalog.size, updated, added, repaired },
    null,
    2,
  ),
);
await mongoose.disconnect();
