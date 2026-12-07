/**
 * Standalone script to clear non-finalized carts.
 * Run: node scripts/clear-carts-standalone.mjs
 *
 * Set MONGO_URI env var or it defaults to localhost.
 */

import mongoose from 'mongoose';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ecommerce';

async function clearCarts() {
  console.log(`Connecting to MongoDB...`);
  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;
  const invoicesCollection = db.collection('invoices');
  const trackersCollection = db.collection('trackers');

  // 1. Delete ALL draft invoices (these are non-finalized carts)
  const draftResult = await invoicesCollection.deleteMany({ status: 'draft' });
  console.log(`Deleted ${draftResult.deletedCount} draft invoice(s)`);

  // 2. Cancel pending invoices older than 48 hours
  const pendingThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const pendingResult = await invoicesCollection.updateMany(
    { status: 'pending', createdAt: { $lte: pendingThreshold } },
    { $set: { status: 'canceled', updatedAt: new Date() } },
  );
  console.log(`Cancelled ${pendingResult.modifiedCount} pending invoice(s) older than 48h`);

  // 3. Clean up old snapp tracker records
  const trackerThreshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days
  const trackerResult = await trackersCollection.deleteMany({
    serviceId: 'snapp',
    createdAt: { $lte: trackerThreshold },
  });
  if (trackerResult.deletedCount > 0) {
    console.log(`Cleaned up ${trackerResult.deletedCount} old Snapp tracker record(s)`);
  }

  console.log('\nDone! Non-finalized carts cleared successfully.');
  await mongoose.disconnect();
  process.exit(0);
}

clearCarts().catch((err) => {
  console.error('Script failed:', err);
  process.exit(1);
});
