// Minimal storefront seed for local header/layout verification (mongosh script).
const appDb = db.getSiblingDB('second-heart-store');

if (appDb.site_info.countDocuments({}) === 0) {
  appDb.site_info.insertOne({
    appName: 'پادیرا',
    description: 'فروشگاه کالای دیجیتال کارکرده',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  print('SEEDED_SITE_INFO');
} else {
  print('SITE_INFO_PRESENT');
}

if (appDb.categories.countDocuments({}) === 0) {
  const now = new Date();
  const roots = [
    ['موبایل', 'mobile'],
    ['لپ‌تاپ', 'laptop'],
    ['تبلت', 'tablet'],
    ['ساعت هوشمند', 'smart-watch'],
    ['هدفون و هندزفری', 'audio'],
    ['کنسول بازی', 'gaming'],
  ];
  const children = {
    mobile: [
      ['سامسونگ', 'samsung'],
      ['اپل', 'apple'],
      ['شیائومی', 'xiaomi'],
    ],
    laptop: [
      ['ایسوس', 'asus'],
      ['لنوو', 'lenovo'],
    ],
    audio: [
      ['هدفون بی‌سیم', 'wireless'],
      ['هندزفری سیمی', 'wired'],
    ],
  };
  roots.forEach(([name, slug], i) => {
    const _id = new ObjectId();
    appDb.categories.insertOne({
      _id,
      name,
      slug,
      parentId: null,
      path: slug,
      ancestors: [],
      depth: 0,
      position: i,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    (children[slug] || []).forEach(([cn, cs], j) => {
      appDb.categories.insertOne({
        name: cn,
        slug: cs,
        parentId: _id,
        path: slug + '/' + cs,
        ancestors: [_id],
        depth: 1,
        position: j,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    });
  });
  print('SEEDED_CATEGORIES');
} else {
  print('CATEGORIES_PRESENT');
}
