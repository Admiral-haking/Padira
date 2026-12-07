import { axiosRequest } from '@/utils/axios-request';

export type BajetPayEnv = {
  baseUrl: string;
  terminalId: string;
  username: string;
  password: string;
};

export type BajetPayCreateOrderInput = {
  orderId: string;
  amountRial: number;
  returnUrl: string;
  mobile: string;
};

export type BajetPayCreateOrderOutput = {
  referenceId: string;
  redirectUrl: string;
  raw: unknown;
};

export type BajetPayVerifyOutput = {
  ok: boolean;
  referenceId?: string;
  code: number;
  message?: string;
  raw: unknown;
};

type BajetPayResponse = {
  success?: boolean;
  message?: string;
  result?: {
    token?: string;
    referenceId?: string;
    referUrl?: string;
    status?: string | number;
    creditAmount?: number;
    cashAmount?: number;
  };
};

function trimBaseUrl(value: string) {
  return value.replace(/\/+$/, '');
}

async function parseJson<T>(response: Response): Promise<T> {
  const body = await response.text();
  try {
    return body ? (JSON.parse(body) as T) : ({} as T);
  } catch (cause) {
    throw Object.assign(new Error('باجت‌پی پاسخ JSON معتبر برنگرداند.'), { cause, body });
  }
}

class BajetPayClient {
  private readonly baseUrl: string;
  private readonly terminalId: string;
  private readonly username: string;
  private readonly password: string;
  private token?: string;
  private tokenExpiresAt = 0;
  private tokenRequest?: Promise<string>;

  constructor(env: BajetPayEnv) {
    this.baseUrl = trimBaseUrl(env.baseUrl);
    this.terminalId = env.terminalId;
    this.username = env.username;
    this.password = env.password;
  }

  private clearToken() {
    this.token = undefined;
    this.tokenExpiresAt = 0;
  }

  private async getToken(force = false): Promise<string> {
    if (!force && this.token && this.tokenExpiresAt > Date.now()) return this.token;
    if (!force && this.tokenRequest) return this.tokenRequest;

    this.clearToken();
    this.tokenRequest = this.requestToken();
    try {
      return await this.tokenRequest;
    } finally {
      this.tokenRequest = undefined;
    }
  }

  private async requestToken(): Promise<string> {
    const payload = await this.post<BajetPayResponse>('token', {
      username: this.username,
      password: this.password,
      terminalId: this.terminalId,
    });
    const token = payload.result?.token;
    if (!payload.success || !token) {
      throw Object.assign(new Error(payload.message || 'دریافت توکن باجت‌پی ناموفق بود.'), {
        status: 401,
        payload,
      });
    }
    this.token = token;
    this.tokenExpiresAt = Date.now() + 14 * 60_000;
    return token;
  }

  private async post<T>(path: string, body: unknown, token?: string): Promise<T> {
    const response = await axiosRequest(`${this.baseUrl}/${path.replace(/^\//, '')}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    const payload = await parseJson<T>(response);
    if (!response.ok) {
      throw Object.assign(new Error(`BajetPay request failed with HTTP ${response.status}`), {
        status: response.status,
        payload,
      });
    }
    return payload;
  }

  private async authorizedPost<T>(path: string, body: unknown): Promise<T> {
    const token = await this.getToken();
    try {
      return await this.post<T>(path, body, token);
    } catch (error) {
      if ((error as { status?: number }).status !== 401) throw error;
      return this.post<T>(path, body, await this.getToken(true));
    }
  }

  async createOrder(input: BajetPayCreateOrderInput): Promise<BajetPayCreateOrderOutput> {
    const payload = await this.authorizedPost<BajetPayResponse>('order', {
      orderId: input.orderId,
      amount: Math.max(0, Math.floor(input.amountRial)),
      returnUrl: input.returnUrl,
      mobile: input.mobile,
    });
    const referenceId = payload.result?.referenceId;
    const redirectUrl = payload.result?.referUrl;
    if (!payload.success || !referenceId || !redirectUrl) {
      throw Object.assign(new Error(payload.message || 'ایجاد پرداخت باجت‌پی ناموفق بود.'), {
        payload,
      });
    }
    return { referenceId, redirectUrl, raw: payload };
  }

  async verify(referenceId: string): Promise<BajetPayVerifyOutput> {
    try {
      const payload = await this.authorizedPost<BajetPayResponse>('verify', { referenceId });
      const status = String(payload.result?.status ?? '').toLowerCase();
      const hasAmount =
        Number(payload.result?.creditAmount ?? 0) > 0 ||
        Number(payload.result?.cashAmount ?? 0) > 0;
      const ok =
        Boolean(payload.success) &&
        (!status || ['success', 'successful', 'completed'].includes(status) || hasAmount);
      return {
        ok,
        referenceId: payload.result?.referenceId ?? referenceId,
        code: ok ? 100 : 0,
        message: payload.message,
        raw: payload,
      };
    } catch (error) {
      const typed = error as { status?: number; payload?: unknown };
      return {
        ok: false,
        code: typed.status ?? -1,
        message: error instanceof Error ? error.message : 'bajetpay_verify_failed',
        raw: typed.payload ?? { error: String(error) },
      };
    }
  }
}

const cache = new Map<string, BajetPayClient>();

export function getBajetPayClient(env: BajetPayEnv) {
  const key = `${env.baseUrl}:${env.terminalId}:${env.username}`;
  let client = cache.get(key);
  if (!client) {
    client = new BajetPayClient(env);
    cache.set(key, client);
  }
  return client;
}
