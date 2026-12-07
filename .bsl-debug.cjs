'use strict';
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if ((from && typeof from === 'object') || typeof from === 'function') {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, {
          get: () => from[key],
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable,
        });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (
  (target = mod != null ? __create(__getProtoOf(mod)) : {}),
  __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule
      ? __defProp(target, 'default', { value: mod, enumerable: true })
      : target,
    mod,
  )
);

// scripts/bsl-debug.mts
var import_node_fs = require('node:fs');

// src/lib/mongoose.ts
var import_mongoose = __toESM(require('mongoose'));
async function connectMongoose() {
  const globalWithMongoose = globalThis;
  if (import_mongoose.default.connection.readyState === 1) {
    return import_mongoose.default;
  }
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not configured');
  }
  if (!globalWithMongoose.__mongooseConnection) {
    if (import_mongoose.default.connection.readyState === 2) {
      globalWithMongoose.__mongooseConnection = import_mongoose.default.connection
        .asPromise()
        .then(() => import_mongoose.default);
    } else {
      import_mongoose.default.set('strictQuery', true);
      globalWithMongoose.__mongooseConnection = import_mongoose.default.connect(mongoUri, {
        serverSelectionTimeoutMS: 5e4,
        autoIndex: process.env.NODE_ENV !== 'production',
      });
    }
  }
  await globalWithMongoose.__mongooseConnection;
  return import_mongoose.default;
}

// src/basalaam/models/variants.ts
var import_mongoose2 = require('mongoose');
var schema = new import_mongoose2.Schema(
  {
    productId: {
      type: import_mongoose2.Schema.Types.ObjectId,
    },
    variantId: {
      type: import_mongoose2.Schema.Types.ObjectId,
    },
    barcode: {
      type: String,
      trim: true,
    },
    sku: {
      type: String,
      trim: true,
    },
    bslVariantId: {
      type: Number,
      default: null,
    },
    bslProductId: {
      type: Number,
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    price: {
      type: Number,
      required: true,
    },
    displayName: {
      type: String,
      required: true,
    },
    vendorId: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
    // adds createdAt and updatedAt fields
  },
);
schema.index({ productId: 1, variantId: 1 });
schema.index({ vendorId: 1, bslProductId: 1, bslVariantId: 1 }, { unique: true });
schema.index({ vendorId: 1, barcode: 1 });
if (process.env.NODE_ENV === 'development') {
  delete import_mongoose2.models.bslVariant;
}
var BslVariantModel =
  import_mongoose2.models.bslVariant || (0, import_mongoose2.model)('bslVariant', schema);
var variants_default = BslVariantModel;

// src/catalog/models/Product.ts
var import_mongoose3 = require('mongoose');
var attributeValueSchema = new import_mongoose3.Schema(
  {
    key: { type: String, required: true },
    value: { type: import_mongoose3.Schema.Types.Mixed },
  },
  { _id: false },
);
var priceSchema = new import_mongoose3.Schema(
  {
    model: { type: String, required: true, enum: ['fixed', 'per_unit'] },
    amount: { type: Number, required: true, min: 0 },
    unitOfMeasure: {
      type: String,
      enum: ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'],
      default: void 0,
    },
  },
  { _id: false },
);
var offerSchema = new import_mongoose3.Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    label: { type: String },
  },
  { _id: false },
);
var inventorySchema = new import_mongoose3.Schema(
  {
    trackingUnit: {
      type: String,
      required: true,
      enum: ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'],
    },
    quantity: { type: Number, required: true, min: 0 },
    lowStockThreshold: { type: Number, min: 0 },
  },
  { _id: false },
);
var variantSchema = new import_mongoose3.Schema(
  {
    sku: { type: String, required: true, trim: true },
    attributeValues: { type: [attributeValueSchema], default: [] },
    price: { type: priceSchema, required: true },
    offer: { type: offerSchema },
    inventory: { type: inventorySchema, required: true },
    minimumOrderQuantity: { type: Number, min: 0 },
    maximumOrderQuantity: { type: Number, min: 0 },
    mediaIds: { type: [import_mongoose3.Schema.Types.ObjectId], default: void 0 },
    barcode: { type: String },
    active: { type: Boolean, default: true },
    colorKey: { type: String },
    colorName: { type: String },
    colorSwatches: { type: [String], default: void 0 },
    colorFamily: {
      type: String,
      enum: [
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
      ],
      default: void 0,
    },
  },
  { timestamps: true },
);
var productSchema = new import_mongoose3.Schema(
  {
    productTypeId: {
      type: import_mongoose3.Schema.Types.ObjectId,
      ref: 'ProductType',
      required: true,
    },
    typeVersion: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String },
    brand: { type: String },
    attributeValues: { type: [attributeValueSchema], default: [] },
    attrs: {
      type: Map,
      of: import_mongoose3.Schema.Types.Mixed,
      default: () => /* @__PURE__ */ new Map(),
    },
    variants: { type: [variantSchema], default: [] },
    categories: { type: [import_mongoose3.Schema.Types.ObjectId], ref: 'Category', default: [] },
    searchableText: { type: String },
    status: {
      type: String,
      enum: ['draft', 'active', 'archived'],
      default: 'draft',
    },
    seoTitle: { type: String },
    seoDescription: { type: String },
    showInCart: { type: Boolean, default: false },
  },
  { timestamps: true },
);
productSchema.index({ categories: 1 });
productSchema.index({ brand: 1 });
productSchema.index({ searchableText: 'text' });
productSchema.index({ 'attrs.size': 1 });
productSchema.index({ 'variants.sku': 1 }, { unique: true, sparse: true });
productSchema.index({ 'variants.barcode': 1 }, { unique: true, sparse: true });
productSchema.index({ 'variants.offer.startsAt': 1 });
productSchema.index({ 'variants.offer.endsAt': 1 });
productSchema.index({ 'variants.colorKey': 1 });
productSchema.index({ 'variants.colorFamily': 1 });
productSchema.index({ 'attrs.color': 1 });
productSchema.index({ 'attrs.colorFamily': 1 });
var ProductModel =
  import_mongoose3.models.Product || (0, import_mongoose3.model)('Product', productSchema);
var Product_default = ProductModel;

// src/utils/fetch.ts
var fetcher = fetch;
if (typeof window === 'undefined') {
  const globals = globalThis;
  if (!globals.File) {
    const nodeRequire = eval('require');
    const { File: NodeFile } = nodeRequire('node:buffer');
    globals.File = NodeFile;
  }
  const nodeRequire = eval('require');
  const { markAsUncloneable } = nodeRequire('node:worker_threads');
  if (typeof markAsUncloneable === 'function') {
    import('undici').then(({ setGlobalDispatcher, fetch: fetch2, ProxyAgent }) => {
      const proxyUrl = process.env.HTTP_PROXY || process.env.http_proxy || '';
      if (proxyUrl) {
        console.log('[Fetch] Using proxy:', proxyUrl);
        try {
          const proxyAgent = new ProxyAgent(proxyUrl);
          setGlobalDispatcher(proxyAgent);
          console.log('[Fetch] ProxyAgent mounted successfully!');
        } catch (e) {
          console.warn('[Fetch] Failed to create ProxyAgent, falling back to direct:', e);
          import('undici')
            .then(({ Agent }) => {
              const agent = new Agent({ keepAliveTimeout: 6e4, connect: { timeout: 3e4 } });
              setGlobalDispatcher(agent);
            })
            .catch((e2) => {
              console.error('[Fetch] Critical: Cannot load undici fallback:', e2);
            });
        }
      } else {
        console.log('[Fetch] No proxy configured, using direct connection');
        import('undici')
          .then(({ Agent }) => {
            const agent = new Agent({ keepAliveTimeout: 6e4, connect: { timeout: 3e4 } });
            setGlobalDispatcher(agent);
          })
          .catch((e2) => {
            console.error('[Fetch] Critical: Cannot load undici fallback:', e2);
          });
      }
      fetcher = fetch2;
      console.log('undici mounted!');
    });
  } else if (process.env.HTTP_PROXY || process.env.http_proxy) {
    console.warn(
      '[Fetch] Skipping external undici dispatcher because this Node.js runtime lacks markAsUncloneable; using native fetch.',
    );
  }
}
var FetchError = class extends Error {
  constructor(message) {
    super(message);
    this.status = 500;
    this.data = {};
  }
};
var MAX_RETRIES = 10;
var RETRIES_DELAY = 1e3 * 3;
var RETRIES_STATUS = [504, 502, 429];
var RATE_LIMIT_RETRY_DELAY = 2e3;
async function Fetch(input, init = {}, retries = 0, rateDelay = RATE_LIMIT_RETRY_DELAY) {
  const isLastTry = retries >= MAX_RETRIES;
  try {
    const response =
      typeof window === 'undefined'
        ? await fetcher(input, {
            ...init,
          })
        : await fetch(input, {
            ...init,
          });
    let data;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch {}
    } else {
      data = await response.text();
    }
    if (!response.ok) {
      const retryError = RETRIES_STATUS.find((x) => x === response.status);
      if (retryError && !isLastTry) {
        await new Promise((res) => setTimeout(res, retryError === 429 ? rateDelay : RETRIES_DELAY));
        return Fetch(input, init, retries + 1, rateDelay * 2);
      }
      const error = new FetchError(`Request Failed With Status ${response.status}`);
      error.status = response.status;
      error.data = data;
      throw error;
    }
    return data;
  } catch (err) {
    const errorCode = err?.cause?.code || err?.code;
    if (errorCode === 'UND_ERR_CONNECT_TIMEOUT' && !isLastTry) {
      console.log('time out is trigged, retrying after ', RETRIES_DELAY / 1e3, 'sec');
      await new Promise((res) => setTimeout(res, RETRIES_DELAY));
      return Fetch(input, init, retries + 1);
    }
    throw err;
  }
}
function Get(input, headers = {}) {
  return Fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'GET',
  });
}
function DELETE(input, headers = {}, body) {
  return Fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'DELETE',
    body: JSON.stringify(body || {}),
  });
}
function POST(input, body, headers = {}) {
  return Fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'POST',
    body: JSON.stringify(body),
  });
}
function PATCH(input, body, headers = {}) {
  return Fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}
function PUT(input, body, headers = {}) {
  return Fetch(input, {
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

// src/basalaam/constants/route.ts
var bslApiRoutes = {
  auth: 'https://auth.basalam.com/oauth/token',
  whoami: 'https://auth.basalam.com/whoami',
  me: 'https://openapi.basalam.com/v1/users/me',
  upload: 'https://openapi.basalam.com/v1/files',
  new_product: (vendor_id) => `https://openapi.basalam.com/v1/vendors/${vendor_id}/products`,
  products: (vendor_id) => `https://openapi.basalam.com/v1/vendors/${vendor_id}/products`,
  orders: 'https://openapi.basalam.com/v1/vendor-parcels',
  order_detail: (parcel_id) => `https://openapi.basalam.com/v1/vendor-parcels/${parcel_id}`,
  order_accept: (parcel_id) =>
    `https://openapi.basalam.com/v1/vendor-parcels/${parcel_id}/set-preparation`,
  order_send: (parcel_id) =>
    `https://openapi.basalam.com/v1/vendor-parcels/${parcel_id}/set-posted`,
  patch_product: (product_id, variation_id) =>
    `https://openapi.basalam.com/v1/products/${product_id}${variation_id ? `/variations/${variation_id}` : ''}`,
  // Bulk product field changes (status/stock/price). Unlike the per-product PATCH
  // — which re-validates the whole product and 422s when e.g. publishing an
  // out-of-stock item — this batch endpoint applies a single field change across
  // many products server-side. (SDK: create_products_bulk_action_request.)
  batch_jobs: (vendor_id) => `https://openapi.basalam.com/v1/vendors/${vendor_id}/batch-jobs`,
  // Official bulk product update (SDK update_bulk_products). Sets status / price /
  // stock per product (and per variation) in ONE call and returns per-product
  // { has_error, error_message }. This is the correct way to un-archive + price
  // + stock together; the per-product PATCH and async batch-jobs don't apply
  // reliably.
  batch_updates: (vendor_id) =>
    `https://openapi.basalam.com/v1/vendors/${vendor_id}/products/batch-updates?continue_on_error=true`,
  // Core read endpoints (SDK docs sec 5) on the same proven v1 gateway.
  product: (product_id) => `https://openapi.basalam.com/v1/products/${product_id}`,
  vendor: (vendor_id) => `https://openapi.basalam.com/v1/vendors/${vendor_id}`,
  categories: `https://openapi.basalam.com/v1/categories`,
  category: (category_id) => `https://openapi.basalam.com/v1/categories/${category_id}`,
  category_attributes: (category_id) =>
    `https://openapi.basalam.com/v1/categories/${category_id}/attributes`,
  working_shipping_methods: (vendor_id) =>
    `https://openapi.basalam.com/v1/vendors/${vendor_id}/shipping-methods`,
  // Product discounts (SDK sec 5): create_discount / delete_discount.
  create_discount: (vendor_id) =>
    `https://openapi.basalam.com/v1/vendors/${vendor_id}/products/discounts`,
  delete_discount: (vendor_id) =>
    `https://openapi.basalam.com/v1/vendors/${vendor_id}/products/discounts`,
  // Order stats (SDK sec 7).
  orders_stats: `https://openapi.basalam.com/v1/vendor-parcels/stats`,
  // Product search (SDK sec 8) — search service host.
  search_products: `https://search.basalam.com/ai-engine/api/v2.0/product/search`,
  // Webhook service (SDK sec 12) — webhook service host.
  webhook_services: `https://webhook.basalam.com/v1/services`,
  webhooks: `https://webhook.basalam.com/v1/webhooks`,
  webhook: (webhook_id) => `https://webhook.basalam.com/v1/webhooks/${webhook_id}`,
  webhook_events: `https://webhook.basalam.com/v1/events`,
  webhook_register: `https://webhook.basalam.com/v1/customers/register`,
  webhook_unregister: `https://webhook.basalam.com/v1/customers/unregister`,
};

// src/settings/models/serviceInfo.ts
var import_mongoose4 = require('mongoose');
var COLLECTION = 'service_info';
var schema2 = new import_mongoose4.Schema({
  service: {
    type: String,
    enum: ['dgk', 'basalaam', 'snapp', 'holoo'],
    required: true,
  },
  id: {
    type: String,
    required: true,
  },
  vendorId: {
    type: String,
    required: true,
  },
  data: {
    type: import_mongoose4.Schema.Types.Mixed,
    required: true,
  },
});
schema2.index({ service: 1, id: -1, vendorId: 1 }, { unique: true });
var ServiceInfoModel =
  import_mongoose4.models[COLLECTION] || (0, import_mongoose4.model)(COLLECTION, schema2);
var serviceInfo_default = ServiceInfoModel;

// src/settings/services/servicesService.ts
async function getServiceInfo(service, id, vendorId2) {
  await connectMongoose();
  const item = await serviceInfo_default.findOne({ service, id, vendorId: vendorId2 }).lean();
  if (!item) return null;
  return item.data;
}

// src/basalaam/services/auth.ts
async function bslBearerHeader(vendorId2) {
  const info = await getServiceInfo('basalaam', 'auth_token', vendorId2);
  if (!info) {
    const error = new Error(
      "\u062A\u0648\u06A9\u0646 \u0628\u0627\u0633\u0644\u0627\u0645 \u06CC\u0627\u0641\u062A \u0646\u0634\u062F. \u0644\u0637\u0641\u0627 \u0627\u0632 \u0635\u0641\u062D\u0647 \u0627\u0635\u0644\u06CC \u0628\u0627\u0633\u0644\u0627\u0645\u060C \u062F\u06A9\u0645\u0647 '\u0630\u062E\u06CC\u0631\u0647 \u062A\u0648\u06A9\u0646' \u0631\u0627 \u06A9\u0644\u06CC\u06A9 \u06A9\u0631\u062F\u0647 \u0648 \u062A\u0648\u06A9\u0646 \u0631\u0627 \u0648\u0627\u0631\u062F \u06A9\u0646\u06CC\u062F.",
    );
    error.status = 401;
    error.code = 'BSL_TOKEN_NOT_FOUND';
    throw error;
  }
  return {
    headers: { Authorization: `Bearer ${info.auth_token}` },
    vendor_id: info.vendor.id,
  };
}

// src/basalaam/services/core.ts
async function bslGetProduct(vendorId2, productId) {
  const { headers } = await bslBearerHeader(vendorId2);
  return Get(bslApiRoutes.product(productId), headers);
}

// scripts/bsl-debug.mts
var ENV_FILE = process.env.HOLOO_ENV_FILE || '.env.production';
try {
  for (const line of (0, import_node_fs.readFileSync)(ENV_FILE, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
      v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
} catch {}
var args = process.argv.slice(2).filter((a) => a !== '--');
var TEST = args.includes('--test');
var [vendorId, barcode] = args.filter((a) => !a.startsWith('--'));
async function main() {
  await connectMongoose();
  if (!vendorId) {
    const vendors = await variants_default.distinct('vendorId');
    console.log(
      JSON.stringify(
        { usage: 'npm run bsl:debug -- <vendorId> [<barcode>] [--test]', vendors },
        null,
        2,
      ),
    );
    process.exit(0);
  }
  if (!barcode) {
    const candidates = await variants_default
      .find(
        { vendorId, variantId: { $ne: null } },
        { barcode: 1, bslProductId: 1, bslVariantId: 1, price: 1, quantity: 1, displayName: 1 },
      )
      .limit(15)
      .lean();
    console.log(JSON.stringify({ vendorId, candidates }, null, 2));
    process.exit(0);
  }
  const dbRecords = await variants_default.find({ vendorId, barcode }).lean();
  const siteProduct = await Product_default.findOne(
    { $or: [{ 'variants.barcode': barcode }, { 'variants.sku': barcode }] },
    { variants: 1, title: 1 },
  ).lean();
  const sv = siteProduct?.variants?.find((v) => v.barcode === barcode || v.sku === barcode);
  const site = sv
    ? { title: siteProduct?.title, priceAmount: sv.price?.amount, stock: sv.inventory?.quantity }
    : null;
  const productIds = [...new Set(dbRecords.map((r) => r.bslProductId).filter(Boolean))];
  const live = [];
  for (const pid of productIds) {
    try {
      const p = await bslGetProduct(vendorId, pid);
      live.push({
        id: p?.id,
        status: p?.status,
        published: p?.published,
        price: p?.price,
        primary_price: p?.primary_price,
        inventory: p?.inventory,
        variants: (p?.variant ?? []).map((v) => ({
          id: v?.id,
          sku: v?.sku,
          price: v?.price,
          primary_price: v?.primary_price,
          stock: v?.stock,
        })),
      });
    } catch (err) {
      live.push({ id: pid, error: err?.data ?? err?.message ?? String(err) });
    }
  }
  let test;
  if (TEST && site && dbRecords.length) {
    const { headers, vendor_id } = await bslBearerHeader(vendorId);
    const priceRial = Math.round((Number(site.priceAmount) || 0) * 10);
    const stock = typeof site.stock === 'number' ? site.stock : 0;
    const byProduct = /* @__PURE__ */ new Map();
    for (const rec of dbRecords) {
      if (!byProduct.has(rec.bslProductId))
        byProduct.set(rec.bslProductId, {
          id: rec.bslProductId,
          status: 2976 /* PUBLISHED */,
        });
      const e = byProduct.get(rec.bslProductId);
      if (rec.bslVariantId)
        (e.variants ||= []).push({ id: rec.bslVariantId, primary_price: priceRial, stock });
      else {
        e.primary_price = priceRial;
        e.stock = stock;
      }
    }
    const data = [...byProduct.values()];
    test = {};
    try {
      const res = await PATCH(bslApiRoutes.batch_updates(vendor_id), { data }, headers);
      test.batchUpdates = { ok: true, sent: { data }, response: res };
    } catch (err) {
      test.batchUpdates = { ok: false, status: err?.status, body: err?.data ?? err?.message };
    }
    const rec0 = dbRecords[0];
    const vbody = { primary_price: priceRial, stock };
    try {
      const res = await PATCH(
        bslApiRoutes.patch_product(rec0.bslProductId, rec0.bslVariantId),
        vbody,
        headers,
      );
      test.variationPatch = { ok: true, sent: vbody, response: res };
    } catch (err) {
      test.variationPatch = { ok: false, status: err?.status, body: err?.data ?? err?.message };
    }
    const pbody = { primary_price: priceRial, stock, status: 2976 /* PUBLISHED */ };
    try {
      const res = await PATCH(bslApiRoutes.patch_product(rec0.bslProductId), pbody, headers);
      test.productPatch = { ok: true, sent: pbody, response: res };
    } catch (err) {
      test.productPatch = { ok: false, status: err?.status, body: err?.data ?? err?.message };
    }
  }
  console.log(
    JSON.stringify(
      {
        vendorId,
        barcode,
        site,
        db: dbRecords.map((r) => ({
          bslProductId: r.bslProductId,
          bslVariantId: r.bslVariantId,
          price: r.price,
          quantity: r.quantity,
          linked: Boolean(r.variantId),
        })),
        live,
        test,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
