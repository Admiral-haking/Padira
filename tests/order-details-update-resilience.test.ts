import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  connectMongoose: vi.fn(),
  findById: vi.fn(),
  updateOne: vi.fn(),
  logAuditLater: vi.fn(),
}));

vi.mock('@/lib/mongoose', () => ({ connectMongoose: mocks.connectMongoose }));
vi.mock('@/models/orders/Invoice', () => ({ InvoiceModel: mocks }));
vi.mock('@/observability/audit-log', () => ({ logAuditLater: mocks.logAuditLater }));
vi.mock('@/services/holoo/auto-sync-sweep', () => ({}));

import { updateInvoiceDetails } from '@/services/orders/invoiceService';

const invoiceId = '507f1f77bcf86cd799439011';

function query<T>(value: T) {
  return { exec: vi.fn().mockResolvedValue(value) };
}

describe('admin order detail updates', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.connectMongoose.mockResolvedValue(undefined);
    mocks.updateOne.mockReturnValue(query({ matchedCount: 1 }));
  });

  it('updates only owned fields without validating legacy fulfilment entries', async () => {
    const invoice = {
      _id: new Types.ObjectId(invoiceId),
      number: '1003',
      addressSnapshot: {
        fname: 'علی',
        lname: 'خریدار',
        phone: '09120000000',
        city: 'تهران',
      },
      transportName: 'پست',
      shippingPaymentMethod: 'online',
      shippingTotal: 100_000,
      shippingPrice: 100_000,
      shippingDeferred: 0,
      subtotal: 1_000_000,
      discountTotal: 0,
      grandTotal: 1_100_000,
      // Legacy data can contain this incomplete entry. Editing the address
      // must not call document.save() and revalidate this unrelated history.
      fulfilment: [{ variantId: new Types.ObjectId(), quantity: 1 }],
    };
    mocks.findById.mockReturnValue(query(invoice));

    const result = await updateInvoiceDetails(invoiceId, { city: 'کرج' });

    expect(result).toMatchObject({ ok: true });
    expect(mocks.updateOne).toHaveBeenCalledWith(
      { _id: invoice._id },
      { $set: { 'addressSnapshot.city': 'کرج' } },
      { runValidators: true },
    );
    expect((invoice as { save?: unknown }).save).toBeUndefined();
  });
});
