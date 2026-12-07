import axios from 'axios';
import { type TapsiOrderFilter, type TapsiProductUpdateItem } from './contracts';
import { getTapsiShopConfig } from './auth';

type TapsiApiEnvelope<T> = {
  success?: boolean;
  messages?: Array<{ message?: string; code?: string; type?: number }>;
  data?: T;
};

export class TapsiShopError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = 'TapsiShopError';
  }
}

type ClientOptions = {
  baseUrl?: string;
  token?: string;
  timeoutMs?: number;
  requestImpl?: typeof axios.request;
};

function segment(value: string | number) {
  return encodeURIComponent(String(value));
}

function providerMessage(body: unknown, status: number) {
  const data = body as { messages?: Array<{ message?: unknown }>; message?: unknown };
  const messages = Array.isArray(data?.messages)
    ? data.messages
        .map((item) => String(item?.message ?? ''))
        .filter(Boolean)
        .join('، ')
    : '';
  return (
    messages || (typeof data?.message === 'string' ? data.message : `TapsiShop HTTP ${status}`)
  );
}

export class TapsiShopClient {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly timeoutMs: number;
  private readonly requestImpl: typeof axios.request;

  constructor(options: ClientOptions = {}) {
    const configured = getTapsiShopConfig();
    this.baseUrl = (options.baseUrl || configured.baseUrl).replace(/\/+$/, '');
    this.token = options.token ?? configured.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.requestImpl = options.requestImpl ?? axios.request;
  }

  private async request<T>(path: string, init: RequestInit = {}, attempt = 0): Promise<T> {
    if (!this.token) {
      throw new TapsiShopError('تپسی‌شاپ تنظیم نشده است', 503, 'TAPSI_NOT_CONFIGURED');
    }
    try {
      const response = await this.requestImpl({
        url: `${this.baseUrl}/${path.replace(/^\//, '')}`,
        method: init.method ?? 'GET',
        timeout: this.timeoutMs,
        validateStatus: () => true,
        transformResponse: [(data) => data],
        headers: {
          accept: 'application/json',
          'client-name': process.env.TAPSISHOP_CLIENT_NAME?.trim() || 'Commerce/1.0',
          'client-version': process.env.TAPSISHOP_CLIENT_VERSION?.trim() || '1.0.0',
          'Tapsi-Shop-Hub-Authorization': this.token,
          ...(init.body ? { 'content-type': 'application/json' } : {}),
        },
        data: init.body,
      });
      const text = typeof response.data === 'string' ? response.data : '';
      let body: unknown = null;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = { message: text.slice(0, 500) };
        }
      }
      if (response.data && !text) body = response.data;
      if (response.status < 200 || response.status >= 300) {
        const retryable =
          init.method?.toUpperCase() !== 'PUT' &&
          init.method?.toUpperCase() !== 'POST' &&
          (response.status === 408 || response.status === 429 || response.status >= 500);
        if (retryable && attempt < 1) {
          const retryAfter = Number(response.headers?.['retry-after']);
          await new Promise((resolve) =>
            setTimeout(
              resolve,
              Number.isFinite(retryAfter) && retryAfter > 0
                ? Math.min(5000, retryAfter * 1000)
                : 500,
            ),
          );
          return this.request<T>(path, init, attempt + 1);
        }
        throw new TapsiShopError(
          providerMessage(body, response.status).replace(
            /token|secret|password|authorization/gi,
            '[REDACTED]',
          ),
          response.status,
          response.status === 401 || response.status === 403
            ? 'TAPSI_AUTH_FAILED'
            : response.status === 429
              ? 'TAPSI_RATE_LIMITED'
              : response.status >= 500
                ? 'TAPSI_UPSTREAM_FAILED'
                : 'TAPSI_VALIDATION_FAILED',
        );
      }
      return body as T;
    } catch (error) {
      if (error instanceof TapsiShopError) throw error;
      if ((error as { code?: string })?.code === 'ECONNABORTED') {
        throw new TapsiShopError('پاسخ تپسی‌شاپ در زمان مجاز دریافت نشد', 504, 'TAPSI_TIMEOUT');
      }
      throw new TapsiShopError('ارتباط با تپسی‌شاپ برقرار نشد', 502, 'TAPSI_NETWORK_ERROR');
    }
  }

  vendorInformation() {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>('/vendor-information');
  }

  listProducts(page: number, pageSize: number) {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>(
      `/products/${Math.max(1, Math.floor(page))}/${Math.min(100, Math.max(1, Math.floor(pageSize)))}`,
    );
  }

  updateProducts(products: TapsiProductUpdateItem[]) {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>('/products', {
      method: 'PUT',
      body: JSON.stringify({ products }),
    });
  }

  listOrders(filter: TapsiOrderFilter) {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>('/orders', {
      method: 'POST',
      body: JSON.stringify(filter),
    });
  }

  orderDetails(orderId: string) {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>(`/orders/${segment(orderId)}`);
  }

  courier(pickupCode: string) {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>(
      `/courier/${segment(pickupCode)}`,
    );
  }

  reviewCourier(input: {
    pickupCode: string;
    isAcceptableCourier: boolean;
    includeShippingBundleProductDetails: boolean;
  }) {
    return this.request<TapsiApiEnvelope<Record<string, unknown>>>('/review-courier', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  }
}

export function getTapsiShopClient() {
  return new TapsiShopClient();
}
