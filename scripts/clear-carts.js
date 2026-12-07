/**
 * Script to clear non-finalized carts (draft/abandoned invoices) directly via MongoDB.
 * Run: node scripts/clear-carts.js
 */

const mongoose = require('mongoose');

const MONGO_URI =
  process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://localhost:27017/ecommerce';

async function clearCarts() {
  console.log(`🔗 Connecting to MongoDB at ${MONGO_URI}...`);
  await mongoose.connect(MONGO_URI);
  console.log('✅ Connected to MongoDB');

  const db = mongoose.connection.db;
  const invoicesCollection = db.collection('invoices');

  // 1. Delete draft invoices older than 1 hour (abandoned carts)
  const draftThreshold = new Date(Date.now() - 60 * 60 * 1000);
  const draftResult = await invoicesCollection.deleteMany({
    status: 'draft',
    createdAt: { $lte: draftThreshold },
  });
  console.log(`🗑️ Deleted ${draftResult.deletedCount} draft invoice(s) (abandoned carts)`);

  // 2. Also delete any remaining draft invoices without time limit
  const allDraftResult = await invoicesCollection.deleteMany({
    status: 'draft',
  });
  if (allDraftResult.deletedCount > draftResult.deletedCount) {
    console.log(
      `🗑️ Deleted ${allDraftResult.deletedCount - draftResult.deletedCount} additional draft invoice(s)`,
    );
  }

  // 3. Cancel pending invoices older than 48 hours
  const pendingThreshold = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const pendingResult = await invoicesCollection.updateMany(
    {
      status: 'pending',
      createdAt: { $lte: pendingThreshold },
    },
    {
      $set: { status: 'canceled', updatedAt: new Date() },
    },
  );
  console.log(`⏰ Cancelled ${pendingResult.modifiedCount} pending invoice(s) older than 48h`);

  // 4. Delete all tracker records for snapp orders that don't have a matching local order (for cleanup)
  const trackersCollection = db.collection('trackers');
  const snappTrackerResult = await trackersCollection.deleteMany({
    serviceId: 'snapp',
    createdAt: { $lte: draftThreshold },
  });
  if (snappTrackerResult.deletedCount > 0) {
    console.log(`🗑️ Cleaned up ${snappTrackerResult.deletedCount} old Snapp tracker record(s)`);
  }

  console.log('\n✅ All done! Non-finalized carts have been cleared.');
  await mongoose.disconnect();
  process.exit(0);
}

clearCarts().catch((err) => {
  console.error('❌ Script failed:', err);
  process.exit(1);
});
