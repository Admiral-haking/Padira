import { beforeEach, describe, expect, it, vi } from 'vitest';

const pendingEntry = {
  _id: '6a43f67a14e9d39108f591c4',
  phone: '09354395264',
  productSlug: 'restocked-product',
  productTitle: 'Restocked Product',
};

const findMock = vi.fn();
const updateOneMock = vi.fn();
const sendStockNotificationSmsMock = vi.fn();
const logErrorLaterMock = vi.fn();

vi.mock('@/lib/mongoose', () => ({
  connectMongoose: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/models/notifications/StockNotification', () => ({
  StockNotificationModel: {
    find: findMock,
    updateOne: updateOneMock,
  },
}));

vi.mock('@/lib/sms', () => ({
  sendStockNotificationSms: sendStockNotificationSmsMock,
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater: logErrorLaterMock,
}));

describe('stock notification SMS delivery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findMock.mockReturnValue({
      select: vi.fn().mockReturnValue({
        lean: vi.fn().mockResolvedValue([pendingEntry]),
      }),
    });
  });

  it('keeps the notification pending when the SMS provider rejects the send', async () => {
    sendStockNotificationSmsMock.mockResolvedValue(false);
    const { notifyProductRestocked } =
      await import('@/services/notifications/stockNotificationService');

    const result = await notifyProductRestocked({ productId: '6a338060d6e176a36f7859ba' });

    expect(result).toEqual({ notified: 0 });
    expect(updateOneMock).not.toHaveBeenCalled();
    expect(logErrorLaterMock).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 'warning',
        source: 'stock-notification.sms',
        metadata: expect.objectContaining({ reason: 'sms_not_sent' }),
      }),
    );
  });
});
