/**
 * Check why only some products go to Torob.
 */
import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce';

async function check() {
  await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;

  const total = await db.collection('products').countDocuments({});
  const active = await db.collection('products').countDocuments({ status: 'active' });

  const activeWithStock = await db.collection('products').countDocuments({
    status: 'active',
    variants: { $elemMatch: { active: true, 'inventory.quantity': { $gt: 0 } } },
  });

  const activeNoStock = await db.collection('products').countDocuments({
    status: 'active',
    $and: [
      { variants: { $exists: true, $ne: [] } },
      { variants: { $not: { $elemMatch: { active: true, 'inventory.quantity': { $gt: 0 } } } } },
    ],
  });

  const activeNoVariants = await db.collection('products').countDocuments({
    status: 'active',
    $or: [{ variants: { $exists: false } }, { variants: { $size: 0 } }],
  });

  // Check price data
  const activeWithPrice = await db.collection('products').countDocuments({
    status: 'active',
    variants: { $elemMatch: { active: true, 'price.amount': { $gt: 0, $exists: true } } },
  });

  // Check what Torob API actually returns - count products that have a price
  const activeWithFinalPrice = await db.collection('products').countDocuments({
    status: 'active',
    variants: {
      $elemMatch: {
        active: true,
        'inventory.quantity': { $gt: 0 },
        'price.amount': { $gt: 0 },
      },
    },
  });

  console.log('\n📊 آمار محصولات برای ترب:');
  console.log('================================');
  console.log(`مجموع کل محصولات: ${total}`);
  console.log(`محصولات active: ${active}`);
  console.log(`active با موجودی>0: ${activeWithStock}`);
  console.log(`active بدون موجودی: ${activeNoStock}`);
  console.log(`active بدون واریانت: ${activeNoVariants}`);
  console.log(`active با واریانت فعال و قیمت: ${activeWithPrice}`);
  console.log(`active با موجودی و قیمت: ${activeWithFinalPrice}`);

  // Show products that are active but get filtered out
  const filteredOut = await db
    .collection('products')
    .find({
      status: 'active',
      $or: [
        { variants: { $exists: false } },
        { variants: { $size: 0 } },
        { variants: { $not: { $elemMatch: { active: true } } } },
      ],
    })
    .project({ title: 1, slug: 1 })
    .limit(20)
    .toArray();

  if (filteredOut.length > 0) {
    console.log(`\n⚠️  محصولاتی که可能是因为 فیلتر شدن: ${filteredOut.length} تا`);
    filteredOut.forEach((p) => {
      console.log(`   - ${p.title} (/${p.slug})`);
    });
  }

  // Check the Torob API result for pagination
  const firstPage = await db
    .collection('products')
    .find({ status: 'active' })
    .sort({ updatedAt: -1, createdAt: -1 })
    .limit(100)
    .project({ title: 1, slug: 1, variants: { $slice: 1 } })
    .toArray();

  const withPrice = firstPage.filter((p) => {
    const v = p.variants?.[0];
    return v?.active && v?.inventory?.quantity > 0 && v?.price?.amount > 0;
  });

  console.log(`\n📋 نمونه ۱۰۰ محصول اول (مرتب‌سازی اخیر):`);
  console.log(`   از این ۱۰۰ تا، ${withPrice.length} تا واریانت فعال با موجودی و قیمت دارند`);

  await mongoose.disconnect();
  process.exit(0);
}

check().catch((err) => {
  console.error(err);
  process.exit(1);
});
