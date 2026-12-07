/**
 * This script clears/resets all non-finalized carts (draft invoices) from MongoDB.
 * Run with: npx tsx scripts/clear-draft-carts.ts
 *
 * This will:
 * 1. Find all invoices with status "draft" older than 1 hour
 * 2. Delete all draft invoices
 * 3. Cancel abandoned "pending" invoices older than 24 hours via the normal
 *    invoice status flow, so inventory is restored exactly once.
 */

import { connectMongoose } from '@/lib/mongoose';
import { InvoiceModel } from '@/models/orders/Invoice';
import { updateInvoiceStatus } from '@/services/orders/invoiceService';

async function clearDraftCarts() {
  console.log('🔗 Connecting to MongoDB...');
  await connectMongoose();
  console.log('✅ Connected to MongoDB');

  // 1. Remove draft invoices older than 1 hour (these are abandoned carts)
  const draftThreshold = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago
  const draftInvoices = await InvoiceModel.find({
    status: 'draft',
    createdAt: { $lte: draftThreshold },
  }).lean();

  console.log(`📋 Found ${draftInvoices.length} draft invoice(s) to clean up`);

  for (const invoice of draftInvoices) {
    console.log(`   - Deleting draft invoice #${invoice.number} from ${invoice.createdAt}`);
    try {
      // Current invoices deduct inventory when they become `pending`, not while
      // they are `draft`. Restoring draft lines here creates phantom stock.
      await InvoiceModel.deleteOne({ _id: invoice._id });
    } catch (err) {
      console.error(`   ❌ Error deleting draft invoice #${invoice.number}:`, err);
    }
  }

  // 2. Cancel pending invoices older than 24 hours
  const pendingThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
  const pendingInvoices = await InvoiceModel.find({
    status: 'pending',
    createdAt: { $lte: pendingThreshold },
  }).lean();

  console.log(`📋 Found ${pendingInvoices.length} pending invoice(s) older than 24h to cancel`);

  for (const invoice of pendingInvoices) {
    console.log(`   - Cancelling pending invoice #${invoice.number} from ${invoice.createdAt}`);
    try {
      const result = await updateInvoiceStatus(invoice._id.toString(), 'canceled');
      if (!result.ok && result.reason !== 'invalid_transition') {
        console.error(`   ❌ Could not cancel invoice #${invoice.number}: ${result.reason}`);
      }
    } catch (err) {
      console.error(`   ❌ Error cancelling invoice #${invoice.number}:`, err);
    }
  }

  console.log('\n✅ Done! Draft carts cleared successfully.');
  process.exit(0);
}

clearDraftCarts().catch((err) => {
  console.error('❌ Script failed:', err);
  process.exit(1);
});
