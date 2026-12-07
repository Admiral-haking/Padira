#!/usr/bin/env node
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { request } = require('./lib/digikala-request.cjs');

const mongoUri = process.env.MONGO_URI || process.env.MONGODB_URI;
if (!mongoUri) throw new Error('MONGO_URI or MONGODB_URI is required');

const normalize = (value) =>
  String(value ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ');
const swatch = (value) => {
  let hash = 0;
  for (const char of String(value)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `#${(hash >>> 0).toString(16).padStart(6, '0').slice(-6).toUpperCase()}`;
};
const keyFor = (name) =>
  `color-${crypto.createHash('sha1').update(normalize(name)).digest('hex').slice(0, 12)}`;

function colorName(item) {
  const theme = (Array.isArray(item?.theme_values) ? item.theme_values : []).find((entry) => {
    const label = String(
      entry?.themeLabel ?? entry?.theme_label ?? entry?.themeType ?? entry?.theme_type ?? '',
    ).toLowerCase();
    return label.includes('رنگ') || label.includes('color') || label.includes('colour');
  });
  const value = theme?.themeValue ?? theme?.theme_value ?? theme?.value ?? theme;
  return String(
    value?.titleFa ??
      value?.title_fa ??
      value?.rtlName ??
      value?.name ??
      value?.title ??
      item?.sku_config?.color ??
      item?.color ??
      '',
  ).trim();
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchPage(token, sellerCode, page) {
  void token;
  void sellerCode;
  return request('/variants', { params: { page, size: 50, sort: 'id', order: 'asc' } });
}

async function syncColors(collection, names) {
  const catalog = new Map();
  for (const name of names) {
    const trimmed = String(name ?? '').trim();
    if (trimmed && !catalog.has(normalize(trimmed))) catalog.set(normalize(trimmed), trimmed);
  }
  const types = await collection.find({}, { projection: { attributes: 1 } }).toArray();
  let added = 0;
  for (const type of types) {
    const attributes = Array.isArray(type.attributes)
      ? type.attributes.map((item) => ({ ...item }))
      : [];
    const index = attributes.findIndex((item) => item?.kind === 'color' || item?.key === 'color');
    const color =
      index >= 0
        ? {
            ...attributes[index],
            values: Array.isArray(attributes[index].values) ? [...attributes[index].values] : [],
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
    const seen = new Set(
      color.values.map((value) => normalize(value?.name ?? value?.rtlName ?? value?.key)),
    );
    for (const [identity, name] of catalog) {
      if (seen.has(identity)) continue;
      color.values.push({
        key: keyFor(name),
        name,
        rtlName: name,
        swatches: [swatch(name)],
        active: true,
      });
      seen.add(identity);
      added += 1;
    }
    if (index >= 0) attributes[index] = color;
    else attributes.push(color);
    await collection.updateOne(
      { _id: type._id },
      { $set: { attributes, updatedAt: new Date() }, $inc: { version: 1 } },
    );
  }
  return { productTypes: types.length, colors: catalog.size, added };
}

await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
const db = mongoose.connection.db;
const serviceInfo = db.collection('service_infos');
const productTypes = db.collection('producttypes');
const authRows = await serviceInfo.find({ service: 'dgk', id: 'auth_token' }).toArray();
const sellerRows = await serviceInfo.find({ service: 'dgk', id: 'seller_code' }).toArray();
const sellerCodes = new Map(
  sellerRows.map((row) => [
    String(row.vendorId),
    String(row.data?.sellerCode ?? row.data?.seller_code ?? '').trim(),
  ]),
);
const names = [];
const vendorResults = [];
for (const row of authRows) {
  const token = String(row.data?.access_token ?? '').trim();
  const sellerCode =
    sellerCodes.get(String(row.vendorId)) || String(process.env.DIGIKALA_SELLER_CODE ?? '').trim();
  if (!token || !sellerCode) {
    vendorResults.push({ vendorId: row.vendorId, status: 'skipped_missing_token_or_seller_code' });
    continue;
  }
  try {
    console.log(`digikala color sync: ${row.vendorId} started`);
    const first = await fetchPage(token, sellerCode, 1);
    const totalPages = Number(first?.data?.pager?.total_pages ?? 1);
    const collect = (body) =>
      (Array.isArray(body?.data?.items) ? body.data.items : []).map(colorName).filter(Boolean);
    names.push(...collect(first));
    for (let page = 2; page <= totalPages; page += 1) {
      await sleep(1100);
      names.push(...collect(await fetchPage(token, sellerCode, page)));
      if (page % 10 === 0 || page === totalPages)
        console.log(`digikala color sync: ${row.vendorId} ${page}/${totalPages}`);
    }
    vendorResults.push({ vendorId: row.vendorId, status: 'ok', pages: totalPages });
  } catch (error) {
    vendorResults.push({
      vendorId: row.vendorId,
      status: 'failed',
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
const result = await syncColors(productTypes, names);
console.log(JSON.stringify({ vendors: vendorResults, ...result }, null, 2));
await mongoose.disconnect();
