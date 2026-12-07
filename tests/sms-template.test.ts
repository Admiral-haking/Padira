import { beforeEach, describe, expect, it, vi } from 'vitest';

const axiosRequestMock = vi.fn();
const loadSiteConfigMock = vi.fn();

vi.mock('@/utils/axios-request', () => ({
  axiosRequest: axiosRequestMock,
}));

vi.mock('@/lib/cache', () => ({
  loadSiteConfig: loadSiteConfigMock,
  loadSiteInfo: vi.fn().mockResolvedValue({ appName: 'پادیرا' }),
}));

vi.mock('@/observability/error-log', () => ({
  logErrorLater: vi.fn(),
}));

describe('Ghasedak template SMS payload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GHASEDAK_API_KEY = 'test-key';
    axiosRequestMock.mockResolvedValue({
      ok: true,
      text: vi.fn().mockResolvedValue('{"isSuccess":true}'),
    });
    loadSiteConfigMock.mockResolvedValue(null);
  });

  it('sends modular order text through the single-SMS endpoint, not OTP', async () => {
    loadSiteConfigMock.mockResolvedValue({
      smsTemplates: {
        orderConfirmation: {
          message: 'سلام {name}، سفارش {order} ثبت شد. مبلغ: {total} تومان.',
        },
      },
    });
    const { sendOrderConfirmationSms } = await import('@/lib/sms');

    await expect(
      sendOrderConfirmationSms('09123456789', { name: 'علی', order: 'INV-1', total: 125000 }),
    ).resolves.toBe(true);

    expect(axiosRequestMock.mock.calls[0][0]).toContain('SendSingleSMS');
    expect(JSON.parse(axiosRequestMock.mock.calls[0][1].body)).toMatchObject({
      receptor: '09123456789',
      message: 'سلام علی، سفارش INV-1 ثبت شد. مبلغ: 125000 تومان.',
    });
  });

  it('removes unresolved modular placeholders instead of exposing them to customers', async () => {
    const { renderSmsMessage } = await import('@/lib/sms');
    expect(renderSmsMessage('سفارش {order} {missing}', { order: 'A-10' })).toBe('سفارش A-10');
  });

  it('keeps OTP parameters free of separators required by the provider', async () => {
    const { sendTemplateSms } = await import('@/lib/sms');
    await sendTemplateSms({ template: 'Otp', variables: ['code'] }, '09123456789', {
      code: '742195',
    });
    const body = JSON.parse(axiosRequestMock.mock.calls[0][1].body);
    expect(body.param1).toBe('742195');
    expect(body.param2).toBeUndefined();
  });

  it('keeps text readable while removing separators from template params', async () => {
    const { sendTemplateSms } = await import('@/lib/sms');

    const sent = await sendTemplateSms(
      { template: 'StockNotification', variables: ['title', 'slug'] },
      '09123456789',
      {
        title: 'کالای تستی ویژه',
        slug: 'http://62.3.41.87/product/test-product_1',
      },
    );

    const body = JSON.parse(axiosRequestMock.mock.calls[0][1].body);
    expect(sent).toBe(true);
    expect(body).toMatchObject({
      templateName: 'StockNotification',
      isVoice: false,
      param1: 'کالای‌تستی‌ویژه',
      param2: 'http6234187producttestproduct1',
    });
  });

  it('does not dispatch bulk SMS while the Padira integration is disabled', async () => {
    const { sendBulkSms } = await import('@/lib/sms');

    await expect(sendBulkSms(['09123456789'], 'پیام آزمایشی')).resolves.toEqual({
      attempted: 0,
      sent: 0,
      failed: 0,
      batches: 0,
    });
    expect(axiosRequestMock).not.toHaveBeenCalled();
  });

  it('converts E.164 Iranian numbers to the local format expected by Ghasedak', async () => {
    const { sendTemplateSms } = await import('@/lib/sms');

    await sendTemplateSms({ template: 'Otp', variables: ['code'] }, '+989123456789', {
      code: '742195',
    });

    const body = JSON.parse(axiosRequestMock.mock.calls[0][1].body);
    expect(body.receptors[0].mobile).toBe('09123456789');
  });

  it('does not call Ghasedak when the receptor is not a valid Iranian mobile', async () => {
    const { sendTemplateSms } = await import('@/lib/sms');

    await expect(
      sendTemplateSms({ template: 'Otp', variables: ['code'] }, '0912-invalid', {
        code: '742195',
      }),
    ).resolves.toBe(false);

    expect(axiosRequestMock).not.toHaveBeenCalled();
  });

  it('falls back to the valid OTP template when the configured login template is stale', async () => {
    loadSiteConfigMock.mockResolvedValue({
      smsTemplates: {
        loginCode: { template: 'verpay', variables: ['code'] },
      },
    });
    axiosRequestMock
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        text: vi.fn().mockResolvedValue(JSON.stringify({ message: 'قالب یافت نشد' })),
      })
      .mockResolvedValueOnce({ ok: true, text: vi.fn().mockResolvedValue('{"isSuccess":true}') });

    const { sendLoginCode } = await import('@/lib/sms');
    await expect(sendLoginCode('09123456789', '742195')).resolves.toBeUndefined();

    expect(axiosRequestMock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(axiosRequestMock.mock.calls[1][1].body)).toMatchObject({
      templateName: 'Otp',
      param1: '742195',
    });
  });

  it('rejects an application-level Ghasedak failure even when HTTP is 200', async () => {
    axiosRequestMock.mockResolvedValue({
      ok: true,
      text: vi
        .fn()
        .mockResolvedValue(JSON.stringify({ isSuccess: false, message: 'کلید نامعتبر' })),
    });
    const { sendTemplateSms } = await import('@/lib/sms');
    await expect(
      sendTemplateSms({ template: 'Otp', variables: ['code'] }, '09123456789', { code: '742195' }),
    ).resolves.toBe(false);
  });
});
