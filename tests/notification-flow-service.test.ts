import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  sendOrderConfirmationSms: vi.fn(),
  sendPaymentReceiptSms: vi.fn(),
  sendOrderProcessingSms: vi.fn(),
  sendShipmentTrackingSms: vi.fn(),
  sendCourierSnappSms: vi.fn(),
  sendCourierMotorSms: vi.fn(),
  sendOrderCompletedSms: vi.fn(),
  sendReviewRequestSms: vi.fn(),
  create: vi.fn(),
}));

vi.mock('@/lib/sms', () => ({
  sendOrderConfirmationSms: mocks.sendOrderConfirmationSms,
  sendPaymentReceiptSms: mocks.sendPaymentReceiptSms,
  sendOrderProcessingSms: mocks.sendOrderProcessingSms,
  sendShipmentTrackingSms: mocks.sendShipmentTrackingSms,
  sendCourierSnappSms: mocks.sendCourierSnappSms,
  sendCourierMotorSms: mocks.sendCourierMotorSms,
  sendOrderCompletedSms: mocks.sendOrderCompletedSms,
  sendReviewRequestSms: mocks.sendReviewRequestSms,
}));

vi.mock('@/models/notifications/NotificationFlowLog', () => ({
  NotificationFlowLogModel: { create: mocks.create },
}));

import { dispatchNotificationFlow } from '@/services/notifications/notificationFlowService';

const base = {
  event: 'order_confirmation' as const,
  recipient: '091212345678',
  entityType: 'invoice' as const,
  entityId: 'invoice-1',
  dedupeKey: 'invoice-1:confirmation',
  payload: { orderCode: 'A-1' },
};

describe('notification flow service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.create.mockResolvedValue(undefined);
    mocks.sendOrderConfirmationSms.mockResolvedValue(true);
    mocks.sendPaymentReceiptSms.mockResolvedValue(true);
    mocks.sendOrderProcessingSms.mockResolvedValue(true);
    mocks.sendShipmentTrackingSms.mockResolvedValue(true);
    mocks.sendCourierSnappSms.mockResolvedValue(true);
    mocks.sendCourierMotorSms.mockResolvedValue(true);
    mocks.sendOrderCompletedSms.mockResolvedValue(true);
    mocks.sendReviewRequestSms.mockResolvedValue(true);
  });

  it('skips a missing recipient and records the reason without calling the provider', async () => {
    await dispatchNotificationFlow({ ...base, recipient: '  ' });
    expect(mocks.sendOrderConfirmationSms).not.toHaveBeenCalled();
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'skipped',
        reason: 'missing_recipient',
        dedupeKey: 'invoice-1:confirmation:sms',
        recipient: undefined,
      }),
    );
  });

  it('routes each event to its matching SMS sender', async () => {
    await dispatchNotificationFlow({ ...base, event: 'courier_motor' });
    expect(mocks.sendCourierMotorSms).toHaveBeenCalledWith('091212345678', base.payload);
    expect(mocks.sendOrderConfirmationSms).not.toHaveBeenCalled();
  });

  it('records successful delivery with a masked recipient and stable dedupe key', async () => {
    await dispatchNotificationFlow(base);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'sent',
        recipient: '0912*****78',
        dedupeKey: 'invoice-1:confirmation:sms',
        metadata: { payloadKeys: ['orderCode'] },
      }),
    );
  });

  it('records provider rejection as skipped instead of reporting a false send', async () => {
    mocks.sendOrderConfirmationSms.mockResolvedValueOnce(false);
    await dispatchNotificationFlow(base);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'skipped',
        reason: 'sms_not_configured_or_rejected',
        recipient: '0912*****78',
      }),
    );
  });

  it('records and rethrows provider errors so callers can retry', async () => {
    const error = new Error('provider_down');
    mocks.sendOrderConfirmationSms.mockRejectedValueOnce(error);

    await expect(dispatchNotificationFlow(base)).rejects.toBe(error);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'failed',
        reason: 'provider_down',
        recipient: '0912*****78',
        dedupeKey: expect.stringMatching(/^invoice-1:confirmation:sms:failed:/),
      }),
    );
  });

  it('swallows duplicate-log writes but propagates other log failures', async () => {
    mocks.create.mockRejectedValueOnce({ code: 11000 });
    await expect(dispatchNotificationFlow(base)).resolves.toBeUndefined();

    mocks.create.mockRejectedValueOnce(new Error('database_down'));
    await expect(dispatchNotificationFlow(base)).rejects.toThrow('database_down');
  });
});
