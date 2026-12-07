import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAuthenticatedUser: vi.fn(),
  updateInvoiceDetails: vi.fn(),
  logErrorLater: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/require-auth', () => ({
  requireAuthenticatedUser: mocks.requireAuthenticatedUser,
}));
vi.mock('@/services/orders/invoiceService', () => ({
  updateInvoiceDetails: mocks.updateInvoiceDetails,
  updateInvoiceProgress: vi.fn(),
  updateInvoiceStatus: vi.fn(),
}));
vi.mock('@/services/payments/paymentService', () => ({
  cancelSnappPayPayment: vi.fn(),
  settleTorobPayment: vi.fn(),
  updateSnappPayPayment: vi.fn(),
}));
vi.mock('@/observability/error-log', () => ({ logErrorLater: mocks.logErrorLater }));

import { updateInvoiceDetailsAction } from '@/app/admin/orders/[id]/actions';

describe('admin order detail action resilience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAuthenticatedUser.mockResolvedValue({ sub: 'admin-1', phone: '09120000000' });
  });

  it('returns an actionable result instead of throwing when the database update fails', async () => {
    mocks.updateInvoiceDetails.mockRejectedValueOnce(new Error('database unavailable'));

    await expect(
      updateInvoiceDetailsAction('507f1f77bcf86cd799439011', { city: 'کرج' }),
    ).resolves.toEqual({ ok: false, reason: 'temporary_unavailable' });

    expect(mocks.logErrorLater).toHaveBeenCalledWith(
      expect.objectContaining({ source: 'admin.orders.update-details' }),
    );
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
