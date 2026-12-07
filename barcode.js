const mongoose = require('mongoose');
const input = require('input');

const { models, model, Schema, Types } = mongoose;
async function connect() {
  await mongoose.connect('mongodb://127.0.0.1:27017/second-heart-store', {
    serverSelectionTimeoutMS: 50_000,
    autoIndex: false,
  });
}

const catCode = {};

connect().then(async () => {
  const ProductModel = models.Product || model('Product', productSchema);

  const CategoryModel = models.Category || model('Category', categorySchema);

  const data = await ProductModel.find({}, { _id: 1, variants: 1, categories: 1, slug: 1 });

  for (let index = 0; index < data.length; index++) {
    const doc = data[index];

    const categories = await CategoryModel.find({ _id: { $in: doc.categories } });

    const fCode = await firstCode(categories);

    for (let i = 0; i < doc.variants.length; i++) {
      const v = doc.variants[i];
      const vcodes = [];

      v.attributeValues.map((x) => {
        if (x.key === 'weightGrams') return;
        if (x.key === 'weight_grams') return;
        if (x.key === 'color') vcodes.push(toInt(x.value.key));
        else vcodes.push(toInt(x.value));
      });

      const barcode = `${fCode.toString().padStart(2, '0')}-${vcodes.filter((x) => !!x).join('-')}-${index.toString().padStart(4, '0')}`;

      data[index].variants[i].barcode = barcode;
    }

    try {
      await doc.save();
    } catch {
      console.log(`${doc.slug} failed`);
    }
  }

  console.log('done');

  process.exit(0);
});

let enums = 1;

async function firstCode(categories) {
  if (!categories.length) return 1;

  for (let index = 0; index < categories.length; index++) {
    const key = categories[index]._id;
    if (catCode[key]) return catCode[key];
  }

  enums++;
  let code = 0;

  while (code === 0) {
    const c = await input.text(
      'what is the code for one of ' +
        categories
          .map((x) => x.slug)
          .join(', ')
          .concat('?'),
    );
    if (Number(c)) code = Number(c);
  }

  catCode[categories[0]._id] = code;

  return code;
}

let num = 1;
const vals = {};

function toInt(val) {
  if (!val) return '';
  if (/^\d+$/i.test(val)) return val.toString().padStart(4, '0');
  if (vals[val]) return vals[val];

  vals[val] = num.toString().padStart(4, '0');
  num++;
}

const attributeValueSchema = new Schema(
  {
    key: { type: String, required: true },
    value: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

const priceSchema = new Schema(
  {
    model: { type: String, required: true, enum: ['fixed', 'per_unit'] },
    amount: { type: Number, required: true, min: 0 },
    unitOfMeasure: {
      type: String,
      enum: ['unit', 'pair', 'kg', 'g', 'lb', 'oz', 'l', 'ml'],
      default: undefined,
    },
  },
  { _id: false },
);

const offerSchema = new Schema(
  {
    amount: { type: Number, required: true, min: 0 },
    startsAt: { type: Date },
    endsAt: { type: Date },
    label: { type: String },
  },
  { _id: false },
);

const inventorySchema = new Schema(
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

const variantSchema = new Schema(
  {
    sku: { type: String, required: true, trim: true },
    attributeValues: { type: [attributeValueSchema], default: [] },
    price: { type: priceSchema, required: true },
    offer: { type: offerSchema },
    inventory: { type: inventorySchema, required: true },
    minimumOrderQuantity: { type: Number, min: 0 },
    maximumOrderQuantity: { type: Number, min: 0 },
    mediaIds: { type: [Schema.Types.ObjectId], default: undefined },
    barcode: { type: String },
    active: { type: Boolean, default: true },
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

const productSchema = new Schema(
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
productSchema.index({ 'variants.offer.startsAt': 1 });
productSchema.index({ 'variants.offer.endsAt': 1 });
productSchema.index({ 'variants.colorKey': 1 });
productSchema.index({ 'variants.colorFamily': 1 });
productSchema.index({ 'attrs.color': 1 });
productSchema.index({ 'attrs.colorFamily': 1 });

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    path: { type: String, required: true, unique: true },
    ancestors: { type: [Schema.Types.ObjectId], default: [] },
    depth: { type: Number, required: true },
    position: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    seoTitle: { type: String },
    seoDescription: { type: String },
    imageId: { type: Schema.Types.ObjectId },
    mediaId: { type: Schema.Types.ObjectId, ref: 'Media', default: undefined },
    productTypeId: { type: Schema.Types.ObjectId, ref: 'ProductType', default: undefined },
  },
  { timestamps: true },
);

categorySchema.index({ parentId: 1, slug: 1 }, { unique: true });
categorySchema.index({ ancestors: 1 });
categorySchema.index({ parentId: 1, position: 1 });
