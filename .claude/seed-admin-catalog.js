// Seed admin user + products with variants + marketplace links for the variants admin UI.
const appDb = db.getSiblingDB('second-heart-store');
const now = new Date();

// ── Admin user ──────────────────────────────────────────────────────────────
const adminPhone = '09120000000';
let admin = appDb.users.findOne({ phone: adminPhone });
if (!admin) {
  const r = appDb.users.insertOne({
    phone: adminPhone,
    fname: 'ادمین',
    lname: 'محلی',
    roles: ['admin'],
    createdAt: now,
    updatedAt: now,
  });
  admin = { _id: r.insertedId };
  print('SEEDED_ADMIN ' + r.insertedId);
} else {
  print('ADMIN_PRESENT ' + admin._id);
}

// ── Catalog products with variants ──────────────────────────────────────────
if (appDb.products.countDocuments({}) === 0) {
  const ptId = new ObjectId();
  const cat = appDb.categories.findOne({ slug: 'mobile' });

  const mkVariant = (o) => ({
    _id: new ObjectId(),
    sku: o.sku,
    attributeValues: [],
    price: { model: 'fixed', amount: o.price },
    ...(o.offer ? { offer: { amount: o.offer } } : {}),
    inventory: {
      trackingUnit: 'unit',
      baseQuantity: o.base,
      quantity: o.qty,
      ...(o.res ? { reservations: o.res } : {}),
    },
    ...(o.barcode ? { barcode: o.barcode } : {}),
    active: o.active !== false,
    ...(o.colorName ? { colorName: o.colorName, colorKey: o.colorKey || 'c' } : {}),
    createdAt: now,
    updatedAt: now,
  });

  const products = [
    {
      title: 'گوشی سامسونگ Galaxy S23',
      slug: 'samsung-galaxy-s23',
      brand: 'Samsung',
      variants: [
        mkVariant({
          sku: 'SGS23-BLK',
          price: 42500000,
          base: 10,
          qty: 7,
          res: { site: 1, digikala: 2 },
          barcode: '001-000101',
          colorName: 'مشکی',
        }),
        mkVariant({
          sku: 'SGS23-GRN',
          price: 43900000,
          offer: 1400000,
          base: 5,
          qty: 5,
          barcode: '001-000102',
          colorName: 'سبز',
        }),
      ],
    },
    {
      title: 'هدفون بی‌سیم Sony WH-1000XM5',
      slug: 'sony-wh-1000xm5',
      brand: 'Sony',
      variants: [
        mkVariant({
          sku: 'XM5-SLV',
          price: 18900000,
          base: 3,
          qty: 1,
          res: { snapp: 2 },
          barcode: '001-000201',
          colorName: 'نقره‌ای',
        }),
      ],
    },
    {
      title: 'لپ‌تاپ ایسوس Vivobook 15',
      slug: 'asus-vivobook-15',
      brand: 'Asus',
      variants: [
        mkVariant({ sku: 'VB15-512', price: 38500000, base: 4, qty: 4, barcode: '001-000301' }),
        mkVariant({
          sku: 'VB15-1TB',
          price: 45200000,
          offer: 2000000,
          base: 0,
          qty: 0,
          barcode: '001-000302',
        }),
      ],
    },
    {
      title: 'ساعت هوشمند اپل واچ SE',
      slug: 'apple-watch-se',
      brand: 'Apple',
      variants: [
        mkVariant({
          sku: 'AWSE-40',
          price: 21500000,
          base: 2,
          qty: 0,
          res: { site: 1, basalaam: 2 },
          barcode: '001-000401',
          colorName: 'استارلایت',
        }),
        mkVariant({
          sku: 'AWSE-44',
          price: 24300000,
          base: 6,
          qty: 6,
          barcode: '001-000402',
          active: false,
          colorName: 'میدنایت',
        }),
      ],
    },
    {
      title: 'تبلت شیائومی Pad 6',
      slug: 'xiaomi-pad-6',
      brand: 'Xiaomi',
      variants: [
        mkVariant({
          sku: 'XPAD6-128',
          price: 19800000,
          offer: 800000,
          base: 12,
          qty: 11,
          res: { site: 1 },
          barcode: '001-000501',
        }),
      ],
    },
    {
      title: 'کنسول PlayStation 5 Slim',
      slug: 'ps5-slim',
      brand: 'Sony',
      variants: [
        mkVariant({ sku: 'PS5-SLIM-D', price: 68900000, base: 2, qty: 2, barcode: '001-000601' }),
      ],
    },
  ];

  const inserted = [];
  products.forEach((p) => {
    const doc = {
      productTypeId: ptId,
      typeVersion: 1,
      title: p.title,
      slug: p.slug,
      brand: p.brand,
      attributeValues: [],
      attrs: {},
      variants: p.variants,
      categories: cat ? [cat._id] : [],
      status: 'active',
      showInCart: true,
      searchableText: p.title + ' ' + p.brand,
      createdAt: now,
      updatedAt: now,
    };
    appDb.products.insertOne(doc);
    inserted.push(doc);
  });
  print('SEEDED_PRODUCTS ' + inserted.length);

  // ── Marketplace links ─────────────────────────────────────────────────────
  const v = (slug, sku) => {
    const p = inserted.find((x) => x.slug === slug);
    return p.variants.find((x) => x.sku === sku);
  };

  const s23b = v('samsung-galaxy-s23', 'SGS23-BLK');
  // Digikala row with an intentional mismatch (site available is 7, dgk says 4).
  appDb.dgkvariants.insertOne({
    variantId: s23b._id,
    barcode: s23b.barcode,
    dgkVariantId: 9001001,
    dgkProductId: 9001,
    quantity: 4,
    active: true,
    displayName: 'Galaxy S23 مشکی',
    vendorId: 'dgk-main',
    price: 42500000,
    sellerReservation: 0,
    digikalaReservation: 0,
    createdAt: now,
    updatedAt: now,
  });

  const xm5 = v('sony-wh-1000xm5', 'XM5-SLV');
  // SnappShop row matching site available (1).
  appDb.snpvariants.insertOne({
    variantId: xm5._id,
    barcode: xm5.barcode,
    snpProductId: 'snp-777',
    quantity: 1,
    displayName: 'Sony XM5',
    vendorId: 'snp-main',
    price: 18900000,
    createdAt: now,
    updatedAt: now,
  });

  const pad6 = v('xiaomi-pad-6', 'XPAD6-128');
  // Basalaam row with a mismatch (site available is 11, bsl says 9).
  appDb.bslvariants.insertOne({
    variantId: pad6._id,
    barcode: pad6.barcode,
    bslVariantId: 5501,
    bslProductId: 55,
    quantity: 9,
    displayName: 'Xiaomi Pad 6',
    vendorId: 'bsl-main',
    price: 19800000,
    sku: pad6.sku,
    createdAt: now,
    updatedAt: now,
  });
  print('SEEDED_MARKETPLACE_LINKS');
} else {
  print('PRODUCTS_PRESENT');
}
