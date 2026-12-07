import { axiosRequest } from '@/utils/axios-request';
type TorobError = {
  code?: number;
  message?: string;
  user_message?: string;
  data?: unknown;
};

type TorobEnvelope<T> =
  | { successful: true; response: T }
  | { successful: false; error?: TorobError };

export type TorobEnv = {
  baseUrl: string;
  clientId: string;
  clientSecret: string;
  username: string;
  password: string;
};

export type TorobEligibility = {
  eligible: boolean;
  title_message?: string;
  description?: string;
};

export type TorobPaymentActionOutput = {
  ok: boolean;
  transactionId?: string;
  raw: unknown;
};

export type TorobPaymentStatus = 'PENDING' | 'VERIFY' | 'SETTLE' | 'REVERT';

export type TorobPaymentStatusOutput = {
  status: TorobPaymentStatus;
  amount?: number;
  transactionId?: string;
  raw: unknown;
};

export type TorobPaymentRequestInput = {
  amountRial: number;
  discountAmountRial?: number;
  externalSourceAmountRial?: number;
  mobile?: string;
  returnURL: string;
  transactionId: string;
  cartList: unknown;
  address: string;
  postalCode: string;
  customerFullName: string;
  city: string;
  province: string;
  registrationPhoneNumber: string;
};

export type TorobPaymentUpdateInput = {
  paymentToken: string;
  amountRial: number;
  discountAmountRial?: number;
  externalSourceAmountRial?: number;
  returnURL?: string;
  transactionId?: string;
  cartList: unknown;
  address?: string;
  postalCode?: string;
  customerFullName?: string;
  city?: string;
  province?: string;
  registrationPhoneNumber?: string;
};

export type TorobPaymentRequestOutput = {
  paymentToken: string;
  paymentPageUrl: string;
};

export type TorobPaymentVerifyOutput = {
  ok: boolean;
  transactionId?: string;
  code?: number;
  raw: unknown;
};

export type TorobPaymentSettleOutput = {
  ok: boolean;
  code?: number;
  raw: unknown;
};

function trimTrailingSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

async function parseJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return text ? (JSON.parse(text) as T) : ({} as T);
  } catch (error) {
    throw Object.assign(new Error('Failed to parse TorobPay response'), {
      cause: error,
      body: text,
    });
  }
}

function unwrap<T>(payload: unknown): T {
  const envelope = payload as { successful?: boolean; response?: T; error?: TorobError };
  if (typeof envelope?.successful === 'boolean') {
    if (envelope.successful) {
      return envelope.response as T;
    }
    const err = envelope.error;
    const code = err?.code;
    const message = err?.user_message || err?.message || 'torob_request_failed';
    throw Object.assign(new Error(message), { code, error: err, payload });
  }

  // OAuth token endpoint may return plain JSON instead of envelope.
  return payload as T;
}

function redactProviderPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
  const record = payload as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(record).map(([key, value]) =>
      /(token|password|secret|authorization)/i.test(key) ? [key, '[REDACTED]'] : [key, value],
    ),
  );
}

function requirePaymentField(value: string | undefined, field: string): string {
  const normalized = value?.trim();
  if (!normalized) {
    throw new Error(`torob_${field}_required`);
  }
  return normalized;
}

class TorobClient {
  private readonly env: TorobEnv;
  private readonly baseUrl: string;
  private readonly basicAuth: string;
  private tokenCache?: { token: string; expiresAt: number };

  constructor(env: TorobEnv) {
    this.env = env;
    this.baseUrl = trimTrailingSlash(env.baseUrl);
    this.basicAuth = `Basic ${Buffer.from(`${env.clientId}:${env.clientSecret}`).toString('base64')}`;
  }

  private async fetchTorob<T>(path: string, init: RequestInit): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const response = await axiosRequest(url, init);

    const payload = await parseJson<unknown>(response);

    if (!response.ok) {
      const err = (payload as { error?: TorobError })?.error;
      throw Object.assign(
        new Error(err?.user_message || err?.message || `TorobPay HTTP ${response.status}`),
        {
          status: response.status,
          code: err?.code,
          payload: redactProviderPayload(payload),
        },
      );
    }

    return unwrap(payload);
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.tokenCache && now < this.tokenCache.expiresAt - 30_000) {
      return this.tokenCache.token;
    }

    const payload = await this.fetchTorob<{ access_token: string }>('/api/online/v1/oauth/token', {
      method: 'POST',
      headers: {
        Authorization: this.basicAuth,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        username: this.env.username,
        password: this.env.password,
      }),
    });

    const token = payload.access_token;
    if (!token) {
      throw new Error('torob_missing_access_token');
    }

    this.tokenCache = {
      token,
      expiresAt: now + 55 * 60 * 1000,
    };

    return token;
  }

  private async authorizedHeaders(): Promise<HeadersInit> {
    const token = await this.getAccessToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  async checkEligibility(amountRial: number): Promise<TorobEligibility> {
    const headers = await this.authorizedHeaders();
    const search = new URLSearchParams({ amount: String(Math.floor(amountRial)) });
    return this.fetchTorob<TorobEligibility>(`/api/online/offer/v1/eligible?${search.toString()}`, {
      method: 'GET',
      headers,
    });
  }

  async requestPayment(input: TorobPaymentRequestInput): Promise<TorobPaymentRequestOutput> {
    const headers = await this.authorizedHeaders();
    const address = requirePaymentField(input.address, 'address');
    const postalCode = requirePaymentField(input.postalCode, 'postal_code');
    const customerFullName = requirePaymentField(input.customerFullName, 'customer_full_name');
    const city = requirePaymentField(input.city, 'city');
    const province = requirePaymentField(input.province, 'province');
    const registrationPhoneNumber = requirePaymentField(
      input.registrationPhoneNumber,
      'registration_phone_number',
    );

    return this.fetchTorob<TorobPaymentRequestOutput>('/api/online/payment/v1/token', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        amount: input.amountRial,
        discountAmount: input.discountAmountRial,
        externalSourceAmount: input.externalSourceAmountRial,
        mobile: input.mobile,
        paymentMethodTypeDto: 'ONLINE_CREDIT',
        returnURL: input.returnURL,
        transactionId: input.transactionId,
        cartList: input.cartList,
        address,
        postalCode,
        customer_full_name: customerFullName,
        city,
        province,
        registration_phone_number: registrationPhoneNumber,
      }),
    });
  }

  async verifyPayment(paymentToken: string): Promise<TorobPaymentVerifyOutput> {
    const headers = await this.authorizedHeaders();
    const response = await this.fetchTorob<{ transactionId?: string }>(
      '/api/online/payment/v1/verify',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ paymentToken }),
      },
    );

    return { ok: true, transactionId: response.transactionId, raw: response };
  }

  async settlePayment(paymentToken: string): Promise<TorobPaymentSettleOutput> {
    const headers = await this.authorizedHeaders();
    const response = await this.fetchTorob<Record<string, unknown>>(
      '/api/online/payment/v1/settle',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ paymentToken }),
      },
    );

    return { ok: true, raw: response };
  }

  async getPaymentStatus(paymentToken: string): Promise<TorobPaymentStatusOutput> {
    const headers = await this.authorizedHeaders();
    const search = new URLSearchParams({
      paymentToken: requirePaymentField(paymentToken, 'payment_token'),
    });
    const response = await this.fetchTorob<{
      status?: string;
      amount?: number;
      transactionId?: string;
    }>(`/api/online/payment/v1/status?${search.toString()}`, {
      method: 'GET',
      headers,
    });
    const status = String(response.status ?? '').toUpperCase() as TorobPaymentStatus;
    if (!['PENDING', 'VERIFY', 'SETTLE', 'REVERT'].includes(status)) {
      throw new Error('torob_invalid_status_response');
    }
    return {
      status,
      amount: response.amount,
      transactionId: response.transactionId,
      raw: response,
    };
  }

  private async runPaymentAction(
    path: string,
    paymentToken: string,
  ): Promise<TorobPaymentActionOutput> {
    const headers = await this.authorizedHeaders();
    const response = await this.fetchTorob<{ transactionId?: string }>(path, {
      method: 'POST',
      headers,
      body: JSON.stringify({ paymentToken: requirePaymentField(paymentToken, 'payment_token') }),
    });
    return { ok: true, transactionId: response.transactionId, raw: response };
  }

  async revertPayment(paymentToken: string): Promise<TorobPaymentActionOutput> {
    return this.runPaymentAction('/api/online/payment/v1/revert', paymentToken);
  }

  async cancelPayment(paymentToken: string): Promise<TorobPaymentActionOutput> {
    return this.runPaymentAction('/api/online/payment/v1/cancel', paymentToken);
  }

  async updatePayment(input: TorobPaymentUpdateInput): Promise<TorobPaymentActionOutput> {
    const headers = await this.authorizedHeaders();
    const body: Record<string, unknown> = {
      paymentToken: requirePaymentField(input.paymentToken, 'payment_token'),
      amount: Math.floor(input.amountRial),
      paymentMethodTypeDto: 'ONLINE_CREDIT',
      cartList: input.cartList,
    };
    if (input.discountAmountRial !== undefined) body.discountAmount = input.discountAmountRial;
    if (input.externalSourceAmountRial !== undefined) {
      body.externalSourceAmount = input.externalSourceAmountRial;
    }
    if (input.returnURL) body.returnURL = input.returnURL;
    if (input.transactionId) body.transactionId = input.transactionId;
    if (input.address) body.address = input.address;
    if (input.postalCode) body.postalCode = input.postalCode;
    if (input.customerFullName) body.customer_full_name = input.customerFullName;
    if (input.city) body.city = input.city;
    if (input.province) body.province = input.province;
    if (input.registrationPhoneNumber) {
      body.registration_phone_number = input.registrationPhoneNumber;
    }

    const response = await this.fetchTorob<{ transactionId?: string }>(
      '/api/online/payment/v1/update',
      {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      },
    );
    return { ok: true, transactionId: response.transactionId, raw: response };
  }
}

const clientCache = new Map<string, TorobClient>();

export function getTorobClient(env: TorobEnv): TorobClient {
  const cacheKey = `${env.baseUrl}:${env.clientId}`;
  let client = clientCache.get(cacheKey);
  if (!client) {
    client = new TorobClient(env);
    clientCache.set(cacheKey, client);
  }
  return client;
}
