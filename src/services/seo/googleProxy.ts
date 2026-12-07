import { SocksProxyAgent } from 'socks-proxy-agent';
import { connectMongoose } from '@/lib/mongoose';
import { SiteConfigModel } from '@/models/settings/SiteConfig';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';

const VALUE_KEYS = ['googleApiProxyUrl', 'googleApiProxy', 'gscProxyUrl'];
const ENV_KEYS = ['GOOGLE_API_PROXY_URL', 'SEO_GOOGLE_API_PROXY_URL'];
const XRAY_SHARE_PROTOCOLS = new Set(['vmess:', 'vless:', 'trojan:', 'ss:']);
const SOCKS_PROTOCOLS = new Set(['socks:', 'socks4:', 'socks4a:', 'socks5:', 'socks5h:']);
const HTTP_PROXY_PROTOCOLS = new Set(['http:', 'https:']);

export type GoogleApiProxyStatus = {
  configured: boolean;
  supported: boolean;
  source?: 'settings' | 'env';
  protocol?: string;
  requiresExternalXray?: boolean;
  message?: string;
};

function cleanProxyInput(value: unknown): string {
  if (typeof value !== 'string') return '';
  const firstToken = value
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .split(/\s+/)
    .find(Boolean);
  return firstToken ?? '';
}

export function readGoogleApiProxyUrlFromValues(values?: Record<string, unknown>): string {
  if (!values) return '';
  for (const key of VALUE_KEYS) {
    const value = cleanProxyInput(values[key]);
    if (value) return value;
  }
  return '';
}

function readGoogleApiProxyUrlFromEnv(): string {
  for (const key of ENV_KEYS) {
    const value = cleanProxyInput(process.env[key]);
    if (value) return value;
  }
  return '';
}

export async function loadGoogleApiProxyUrl(
  values?: Record<string, unknown>,
): Promise<{ url: string; source?: 'settings' | 'env' }> {
  const fromValues = readGoogleApiProxyUrlFromValues(values);
  if (fromValues) return { url: fromValues, source: 'settings' };

  if (!values) {
    try {
      await connectMongoose();
      const cfg = await SiteConfigModel.findOne({ siteKey: getSiteSettingsKey() })
        .select({ values: 1 })
        .lean();
      const fromDb = readGoogleApiProxyUrlFromValues(
        (cfg?.values ?? {}) as Record<string, unknown>,
      );
      if (fromDb) return { url: fromDb, source: 'settings' };
    } catch {
      // Best-effort settings lookup; env fallback below keeps Google clients usable.
    }
  }

  const fromEnv = readGoogleApiProxyUrlFromEnv();
  return fromEnv ? { url: fromEnv, source: 'env' } : { url: '' };
}

export function describeGoogleApiProxy(
  rawUrl: string,
  source?: 'settings' | 'env',
): GoogleApiProxyStatus {
  const url = cleanProxyInput(rawUrl);
  if (!url) return { configured: false, supported: false };

  try {
    const parsed = new URL(url);
    if (HTTP_PROXY_PROTOCOLS.has(parsed.protocol) || SOCKS_PROTOCOLS.has(parsed.protocol)) {
      return {
        configured: true,
        supported: true,
        source,
        protocol: parsed.protocol.replace(':', ''),
      };
    }

    if (XRAY_SHARE_PROTOCOLS.has(parsed.protocol)) {
      return {
        configured: true,
        supported: false,
        source,
        protocol: parsed.protocol.replace(':', ''),
        requiresExternalXray: true,
        message: 'v2ray_share_link_requires_local_xray_proxy',
      };
    }

    return {
      configured: true,
      supported: false,
      source,
      protocol: parsed.protocol.replace(':', ''),
      message: 'unsupported_proxy_protocol',
    };
  } catch {
    return {
      configured: true,
      supported: false,
      source,
      message: 'invalid_proxy_url',
    };
  }
}

export async function loadGoogleApiProxyStatus(
  values?: Record<string, unknown>,
): Promise<GoogleApiProxyStatus> {
  const { url, source } = await loadGoogleApiProxyUrl(values);
  return describeGoogleApiProxy(url, source);
}

export function buildGoogleTransporterOptions(
  rawUrl?: string,
): Record<string, unknown> | undefined {
  const url = cleanProxyInput(rawUrl);
  const status = describeGoogleApiProxy(url);
  if (!status.configured || !status.supported) return undefined;

  const parsed = new URL(url);
  const base: Record<string, unknown> = {
    timeout: Number(process.env.GOOGLE_API_TIMEOUT_MS || 60_000),
    retry: true,
    retryConfig: {
      retry: Number(process.env.GOOGLE_API_RETRY_COUNT || 3),
      noResponseRetries: 2,
      retryDelay: 1000,
      httpMethodsToRetry: ['GET', 'POST'],
      statusCodesToRetry: [
        [408, 408],
        [429, 429],
        [500, 599],
      ],
    },
  };

  if (SOCKS_PROTOCOLS.has(parsed.protocol)) {
    return { ...base, agent: new SocksProxyAgent(url) };
  }

  return { ...base, proxy: url };
}
