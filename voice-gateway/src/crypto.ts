import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

export function asEncryptionKey(value: string | Buffer): Buffer {
  if (Buffer.isBuffer(value)) {
    if (value.length !== 32)
      throw new Error("VOICE_DATA_ENCRYPTION_KEY must be 32 bytes.");
    return value;
  }
  if (/^[a-f0-9]{64}$/i.test(value)) return Buffer.from(value, "hex");
  if (/^[A-Za-z0-9+/]{43}=?$/.test(value)) {
    const decoded = Buffer.from(value, "base64");
    if (decoded.length === 32) return decoded;
  }
  if (Buffer.byteLength(value, "utf8") === 32)
    return Buffer.from(value, "utf8");
  throw new Error(
    "VOICE_DATA_ENCRYPTION_KEY must be 32-byte base64, hex, or test-only raw value.",
  );
}

export function encryptSecret(value: string, key: string | Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", asEncryptionKey(key), iv);
  const encrypted = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return `v1:${iv.toString("base64")}:${cipher.getAuthTag().toString("base64")}:${encrypted.toString("base64")}`;
}

export function decryptSecret(value: string, key: string | Buffer): string {
  const [version, ivEncoded, tagEncoded, cipherEncoded] = value.split(":");
  if (version !== "v1" || !ivEncoded || !tagEncoded || !cipherEncoded)
    throw new Error("Encrypted value is invalid.");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    asEncryptionKey(key),
    Buffer.from(ivEncoded, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagEncoded, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(cipherEncoded, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function hashPhone(phone: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${phone}`).digest("hex");
}
