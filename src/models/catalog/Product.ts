import { Schema, model, models, type HydratedDocument, type Model, Types } from 'mongoose';
import type { ColorFamily } from './ProductType';

export type ProductStatus = 'draft' | 'active' | 'archived';

export interface AttributeValue {
  key: string;
  value: unknown;
}

export interface PriceModel {
  model: 'fixed' | 'per_unit';
  amount: number;
  costPrice?: number;
  unitOfMeasure?: 'unit' | 'pair' | 'kg' | 'g' | 'lb' | 'oz' | 'l' | 'ml';
}

export interface OfferModel {
  amount: number;
  startsAt?: Date;
  endsAt?: Date;
  label?: string;
}

export interface InventoryModel {
  trackingUnit: 'unit' | 'pair' | 'kg' | 'g' | 'lb' | 'oz' | 'l' | 'ml';
  baseQuantity?: number;
  quantity: number;
  lowStockThreshold?: number;
  reservations?: {
    site?: number;
    digikala?: number;
    snapp?: number;
    basalaam?: number;
  };
  /** Internal WMS coordination counter used to serialize structural variant edits. */
  wmsVersion?: number;
  /** Monotonic counter for every stock/reservation mutation on this variant. */
  inventoryVersion?: number;
  lastStockChangeAt?: Date;
  lastStockChangeReason?: string;
  frozen?: boolean;
  frozenAt?: Date;
  frozenReason?: string;
}

/**
 * Per-storefront price for one variant.
 *
 * The catalog is shared between پادیرا and پادیرا (see
 * {@link file://../../services/settings/siteScope.ts}), but each storefront prices
 * its own shelf. One entry per site key; `variants[].price` stays the base price —
 * what the marketplaces (Digikala/Snapp/Basalaam/Torob) are fed, and the fallback
 * for any variant that has no entry for the site being served.
 *
 * Resolve through `resolveSitePrice`/`sitePriceExpr` in
 * {@link file://../../services/catalog/sitePricing.ts} — never read this array
 * directly, or JS and the aggregation pipelines will drift apart.
 */
export interface SitePriceModel {
  site: string;
  amount: number;
  costPrice?: number;
  offer?: OfferModel;
}

export interface VariantSchema {
  _id: Types.ObjectId;
  sku: string;
  attributeValues: AttributeValue[];
  price: PriceModel;
  sitePrices?: SitePriceModel[];
  offer?: OfferModel;
  inventory: InventoryModel;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  mediaIds?: Types.ObjectId[];
  barcode?: string;
  active: boolean;
  tapinProductId?: number;
  tapinCategoryId?: string;
  tapinSyncedAt?: Date;
  tapinMappings?: Array<{
    shopId: string;
    productId: number;
    categoryId: string;
    syncedAt: Date;
  }>;
  colorKey?: string;
  colorName?: string;
  colorSwatches?: string[];
  colorFamily?: ColorFamily;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductSchema {
  productTypeId: Types.ObjectId;
  typeVersion: number;
  title: string;
  slug: string;
  description?: string;
  brand?: string;
  attributeValues: AttributeValue[];
  attrs: Map<string, unknown>;
  variants: VariantSchema[];
  categories: Types.ObjectId[];
  /** Site keys this product is visible on (multi-site shared catalog). */
  sites: string[];
  searchableText?: string;
  status: ProductStatus;
  showInCart: boolean;
  bundleProductIds?: Types.ObjectId[];
  seoTitle?: string;
  seoDescription?: string;
  videoUrl?: string;
  model3d?: {
    mediaId: Types.ObjectId;
    filename?: string;
    autoRotate?: boolean;
    initialRotation?: number;
    backgroundColor?: string;
    lightIntensity?: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export type ProductDocument = HydratedDocument<ProductSchema>;

const attributeValueSchema = new Schema<AttributeValue>(
  {
    key: { type: String, required: true },
    value: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

const priceSchema = new Schema<PriceModel>(
  {
    model: { type: String, required: true, enum: ['fixed', 'per_unit'] },
    amount: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, default: undefined },
    unitOfMeasure: {
      type: String,
      enum: ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'],
      default: undefined,
    },
  },
  { _id: false },
);

const offerSchema = new Schema<OfferModel>(
  {
    amount: { type: Number, required: true, min: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    label: { type: String },
  },
  { _id: false },
);

const inventorySchema = new Schema<InventoryModel>(
  {
    trackingUnit: {
      type: String,
      required: true,
      enum: ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'],
    },
    baseQuantity: { type: Number, min: 0 },
    quantity: { type: Number, required: true, min: 0 },
    lowStockThreshold: { type: Number, min: 0 },
    reservations: {
      site: { type: Number, min: 0 },
      digikala: { type: Number, min: 0 },
      snapp: { type: Number, min: 0 },
      basalaam: { type: Number, min: 0 },
    },
    wmsVersion: { type: Number, min: 0, default: 0, select: false },
    inventoryVersion: { type: Number, min: 0, default: 0 },
    lastStockChangeAt: { type: Date },
    lastStockChangeReason: { type: String, trim: true },
    frozen: { type: Boolean, default: false },
    frozenAt: { type: Date },
    frozenReason: { type: String, trim: true },
  },
  { _id: false },
);

const sitePriceSchema = new Schema<SitePriceModel>(
  {
    site: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, min: 0, default: undefined },
    offer: { type: offerSchema, default: undefined },
  },
  { _id: false },
);

const variantSchema = new Schema<VariantSchema>(
  {
    sku: { type: String, required: true, trim: true },
    attributeValues: { type: [attributeValueSchema], default: [] },
    price: { type: priceSchema, required: true },
    // Absent = this variant is sold at the base `price` on every storefront.
    sitePrices: { type: [sitePriceSchema], default: undefined },
    offer: { type: offerSchema },
    inventory: { type: inventorySchema, required: true },
    minimumOrderQuantity: { type: Number, min: 0 },
    maximumOrderQuantity: { type: Number, min: 0 },
    mediaIds: { type: [Schema.Types.ObjectId], default: undefined },
    barcode: { type: String },
    active: { type: Boolean, default: true },
    tapinProductId: { type: Number, min: 1 },
    tapinCategoryId: { type: String, trim: true },
    tapinSyncedAt: { type: Date },
    tapinMappings: {
      type: [
        new Schema(
          {
            shopId: { type: String, required: true, trim: true },
            productId: { type: Number, required: true, min: 1 },
            categoryId: { type: String, required: true, trim: true },
            syncedAt: { type: Date, required: true },
          },
          { _id: false },
        ),
      ],
      default: undefined,
    },
    colorKey: { type: String },
    colorName: { type: String },
    colorSwatches: { type: [String], default: undefined },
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
      default: undefined,
    },
  },
  { timestamps: true },
);

const productSchema = new Schema<ProductSchema>(
  {
    productTypeId: { type: Schema.Types.ObjectId, ref: 'ProductType', required: true },
    typeVersion: { type: Number, required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String },
    brand: { type: String },
    attributeValues: { type: [attributeValueSchema], default: [] },
    attrs: { type: Map, of: Schema.Types.Mixed, default: () => new Map() },
    variants: { type: [variantSchema], default: [] },
    categories: { type: [Schema.Types.ObjectId], ref: 'Category', default: [] },
    // Site keys this product is visible on. Empty/absent = visible everywhere
    // (legacy/unscoped) until the multi-site backfill migration assigns it.
    sites: { type: [String], default: undefined },
    searchableText: { type: String },
    status: {
      type: String,
      enum: ['draft', 'active', 'archived'],
      default: 'draft',
    },
    seoTitle: { type: String },
    seoDescription: { type: String },
    videoUrl: { type: String },
    model3d: {
      mediaId: { type: Schema.Types.ObjectId, ref: 'Media' },
      filename: { type: String, trim: true },
      autoRotate: { type: Boolean, default: true },
      initialRotation: { type: Number, min: -180, max: 180, default: 20 },
      backgroundColor: { type: String, trim: true, default: '#F7F8FA' },
      lightIntensity: { type: Number, min: 0.2, max: 3, default: 1.2 },
    },
    showInCart: { type: Boolean, default: false },
    bundleProductIds: { type: [Schema.Types.ObjectId], ref: 'Product', default: [] },
  },
  { timestamps: true },
);

productSchema.index({ categories: 1 });
productSchema.index({ sites: 1 });
productSchema.index({ brand: 1 });
productSchema.index({ searchableText: 'text' });
productSchema.index({ 'attrs.size': 1 });
productSchema.index({ 'variants.sku': 1 }, { unique: true, sparse: true });
productSchema.index({ 'variants.barcode': 1 }, { unique: true, sparse: true });
productSchema.index({ 'variants.tapinProductId': 1 }, { unique: true, sparse: true });
productSchema.index(
  { 'variants.tapinMappings.shopId': 1, 'variants.tapinMappings.productId': 1 },
  { unique: true, sparse: true, name: 'tapin_variant_shop_product_unique' },
);
productSchema.index({ 'variants.inventory.inventoryVersion': 1 });
productSchema.index({ 'variants.inventory.lastStockChangeAt': -1 });
productSchema.index({ 'variants.inventory.lastStockChangeAt': -1, 'variants.barcode': 1 });
productSchema.index({ 'variants._id': 1, 'variants.inventory.inventoryVersion': 1 });
productSchema.index({ 'variants.inventory.frozen': 1, 'variants.inventory.lastStockChangeAt': -1 });
productSchema.index({ 'variants.sitePrices.site': 1 });
productSchema.index({ 'variants.sitePrices.site': 1, 'variants.sitePrices.amount': 1 });
productSchema.index({ 'variants.offer.startsAt': 1 });
productSchema.index({ 'variants.offer.endsAt': 1 });
productSchema.index({ 'variants.colorKey': 1 });
productSchema.index({ 'variants.colorFamily': 1 });
productSchema.index({ 'attrs.color': 1 });
productSchema.index({ 'attrs.colorFamily': 1 });

const ProductModel: Model<ProductSchema> =
  models.Product || model<ProductSchema>('Product', productSchema);

export default ProductModel;
