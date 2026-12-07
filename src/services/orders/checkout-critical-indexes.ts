import { InvoiceModel } from '@/models/orders/Invoice';
import { PaymentTransactionModel } from '@/models/Payment';

const globalState = globalThis as typeof globalThis & {
  __checkoutCriticalIndexes?: Promise<void>;
};

/**
 * Production disables Mongoose autoIndex. These unique indexes are correctness
 * constraints, not query optimizations, so checkout must not proceed without
 * them. `createIndexes` is additive and does not drop unrelated indexes.
 */
export async function ensureCheckoutCriticalIndexes(): Promise<void> {
  globalState.__checkoutCriticalIndexes ??= Promise.all([
    InvoiceModel.createIndexes(),
    PaymentTransactionModel.createIndexes(),
  ])
    .then(() => undefined)
    .catch((error) => {
      globalState.__checkoutCriticalIndexes = undefined;
      throw error;
    });
  await globalState.__checkoutCriticalIndexes;
}
