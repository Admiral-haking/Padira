import { importSPKI, jwtVerify } from 'jose';
import type { NextRequest } from 'next/server';

import { TOROB_PUBLIC_KEY, TOROB_TOKEN_VERSION } from './constants';

let torobPublicKeyPromise: ReturnType<typeof importSPKI> | undefined;

function getTorobPublicKey() {
  if (!torobPublicKeyPromise) {
    torobPublicKeyPromise = importSPKI(TOROB_PUBLIC_KEY, 'EdDSA');
  }
  return torobPublicKeyPromise;
}

export function normalizeTorobHost(value: string | null): string {
  const host = (value ?? '').split(',')[0]?.trim().toLowerCase() ?? '';
  if (!host) return '';
  try {
    return new URL(host.includes('://') ? host : `https://${host}`).host;
  } catch {
    return host.replace(/^https?:\/\//, '').split('/')[0] ?? '';
  }
}

export function getTorobAudiences(req: NextRequest): string[] {
  return Array.from(
    new Set(
      [
        normalizeTorobHost(req.headers.get('host')),
        normalizeTorobHost(req.headers.get('x-forwarded-host')),
        normalizeTorobHost(process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || null),
      ].filter(Boolean),
    ),
  );
}

/**
 * Torob's published v3 contract uses the C-prefixed header while older
 * integrations used X-. Accept both spellings, but reject conflicting values
 * rather than silently choosing one.
 */
export function getTorobTokenVersion(headers: Pick<Headers, 'get'>): string | null {
  const documentedVersion = headers.get('C-Torob-Token-Version');
  const legacyVersion = headers.get('X-Torob-Token-Version');
  if (documentedVersion && legacyVersion && documentedVersion !== legacyVersion) return null;
  return documentedVersion ?? legacyVersion;
}

export async function validateTorobJwt(req: NextRequest): Promise<void> {
  const token = req.headers.get('X-Torob-Token');
  const tokenVersion = getTorobTokenVersion(req.headers);

  if (!token) {
    throw new Error('missing_token');
  }
  if (tokenVersion !== TOROB_TOKEN_VERSION) {
    throw new Error('invalid_token_version');
  }

  const audiences = getTorobAudiences(req);
  if (!audiences.length) {
    throw new Error('missing_audience');
  }

  const publicKey = await getTorobPublicKey();
  await jwtVerify(token, publicKey, {
    algorithms: ['EdDSA'],
    audience: audiences,
    requiredClaims: ['aud', 'exp', 'nbf'],
  });
}
