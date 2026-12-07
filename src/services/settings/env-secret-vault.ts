const VERSION = 'v1';
const ALGORITHM = 'AES-GCM';
const AUTH_TAG_BYTES = 16;

function encode(value: Uint8Array): string {
  let binary = '';
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decode(value: string): Uint8Array {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function asArrayBuffer(value: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(value.byteLength);
  copy.set(value);
  return copy.buffer as ArrayBuffer;
}

function webCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is not available');
  return globalThis.crypto;
}

async function encryptionKey(): Promise<CryptoKey> {
  const source =
    process.env.SITE_CONFIG_ENCRYPTION_KEY?.trim() ||
    process.env.JWT_SECRET?.trim() ||
    process.env.MONGO_URI?.trim();
  if (!source) throw new Error('SITE_CONFIG_ENCRYPTION_KEY is not configured');
  const digest = await webCrypto().subtle.digest('SHA-256', new TextEncoder().encode(source));
  return webCrypto().subtle.importKey('raw', digest, { name: ALGORITHM }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function sealEnvSecret(value: string): Promise<string> {
  const normalized = value.trim();
  if (!normalized) throw new Error('Secret value must not be empty');
  const iv = new Uint8Array(12);
  webCrypto().getRandomValues(iv);
  const ciphertextWithTag = new Uint8Array(
    await webCrypto().subtle.encrypt(
      { name: ALGORITHM, iv: asArrayBuffer(iv), tagLength: AUTH_TAG_BYTES * 8 },
      await encryptionKey(),
      asArrayBuffer(new TextEncoder().encode(normalized)),
    ),
  );
  const ciphertext = ciphertextWithTag.slice(0, -AUTH_TAG_BYTES);
  const authTag = ciphertextWithTag.slice(-AUTH_TAG_BYTES);
  return [VERSION, encode(iv), encode(authTag), encode(ciphertext)].join('.');
}

export function isSealedEnvSecret(value: unknown): value is string {
  return (
    typeof value === 'string' && value.startsWith(`${VERSION}.`) && value.split('.').length === 4
  );
}

export async function openEnvSecret(value: string): Promise<string> {
  if (!isSealedEnvSecret(value)) throw new Error('Unsupported encrypted secret format');
  const [, ivValue, authTagValue, ciphertextValue] = value.split('.');
  const iv = decode(ivValue);
  const authTag = decode(authTagValue);
  const ciphertext = decode(ciphertextValue);
  const ciphertextWithTag = new Uint8Array(ciphertext.length + authTag.length);
  ciphertextWithTag.set(ciphertext);
  ciphertextWithTag.set(authTag, ciphertext.length);
  const plaintext = await webCrypto().subtle.decrypt(
    { name: ALGORITHM, iv: asArrayBuffer(iv), tagLength: AUTH_TAG_BYTES * 8 },
    await encryptionKey(),
    asArrayBuffer(ciphertextWithTag),
  );
  return new TextDecoder().decode(plaintext);
}
