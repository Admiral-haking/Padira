import mongoose from 'mongoose';

import { connectMongoose } from '../src/lib/mongoose';
import ProductModel from '../src/models/catalog/Product';
import { InvoiceModel } from '../src/models/orders/Invoice';
import { PaymentTransactionModel } from '../src/models/Payment';
import { RefundModel } from '../src/models/Refund';
import {
  AccountModel,
  JournalEntryModel,
  ExpenseModel,
  SettlementModel,
  CashAccountModel,
  FinancialPeriodModel,
} from '../src/models/accounting/Accounting';
import DgkOrderModel from '../src/models/digikala/orders';
import BslOrderModel from '../src/models/basalaam/orders';
import SnpOrderModel from '../src/models/snapp/orders';
import { ensureDefaultChart, postInvoiceSale } from '../src/services/accounting/financialService';

const apply = process.argv.includes('--apply');

async function run() {
  await connectMongoose();
  const invoices = await InvoiceModel.find({
    $or: [
      { status: 'paid', paidAt: { $exists: false } },
      { status: 'refunded', refundedAt: { $exists: false } },
      { 'lines.unitCostSnapshot': { $exists: false } },
    ],
  }).lean();
  const productIds = [
    ...new Set(invoices.flatMap((invoice) => invoice.lines.map((line) => String(line.productId)))),
  ];
  const products = await ProductModel.find({ _id: { $in: productIds } }, { variants: 1 }).lean();
  const costs = new Map<string, number>();
  for (const product of products) {
    for (const variant of product.variants ?? []) {
      const cost = variant.price?.costPrice;
      if (typeof cost === 'number') costs.set(String(variant._id), cost);
    }
  }
  const operations = [] as any[];
  for (const invoice of invoices) {
    const set: Record<string, unknown> = {};
    if (invoice.status === 'paid' && !invoice.paidAt) {
      const payment = await PaymentTransactionModel.findOne({
        invoiceId: invoice._id,
        status: { $in: ['paid', 'verified'] },
      })
        .sort({ paidAt: -1, updatedAt: -1 })
        .lean();
      set.paidAt = payment?.paidAt ?? payment?.updatedAt ?? invoice.updatedAt ?? invoice.createdAt;
    }
    if (invoice.status === 'refunded' && !invoice.refundedAt)
      set.refundedAt = invoice.updatedAt ?? invoice.createdAt;
    set.lines = invoice.lines.map((line) => ({
      ...line,
      ...(line.unitCostSnapshot == null && costs.has(String(line.variantId))
        ? { unitCostSnapshot: costs.get(String(line.variantId)), costSnapshotEstimated: true }
        : {}),
    }));
    operations.push({ updateOne: { filter: { _id: invoice._id }, update: { $set: set } } });
  }
  console.info(
    JSON.stringify(
      { dryRun: !apply, invoices: invoices.length, operations: operations.length },
      null,
      2,
    ),
  );
  if (!apply) return;
  if (operations.length) await InvoiceModel.bulkWrite(operations, { ordered: false });
  await PaymentTransactionModel.updateMany({ status: 'paid', paidAt: { $exists: false } }, [
    { $set: { paidAt: { $ifNull: ['$updatedAt', '$createdAt'] } } },
  ]);
  await ensureDefaultChart();
  const paidInvoices = await InvoiceModel.find({ status: 'paid' }, { _id: 1 }).lean();
  for (const invoice of paidInvoices) {
    await postInvoiceSale(String(invoice._id));
  }
  await Promise.all([
    InvoiceModel.syncIndexes(),
    PaymentTransactionModel.syncIndexes(),
    RefundModel.syncIndexes(),
    AccountModel.syncIndexes(),
    JournalEntryModel.syncIndexes(),
    ExpenseModel.syncIndexes(),
    SettlementModel.syncIndexes(),
    CashAccountModel.syncIndexes(),
    FinancialPeriodModel.syncIndexes(),
    DgkOrderModel.syncIndexes(),
    BslOrderModel.syncIndexes(),
    SnpOrderModel.syncIndexes(),
  ]);
  console.info('accounting migration applied');
}

run().finally(() => mongoose.disconnect());
