import { createHmac, timingSafeEqual } from "node:crypto";

export type SignatureBody = string | Buffer | Uint8Array;

function signaturePayload(
  timestamp: string,
  body: SignatureBody,
): string | Buffer {
  if (typeof body === "string") return `${timestamp}.${body}`;
  return Buffer.concat([Buffer.from(`${timestamp}.`), Buffer.from(body)]);
}

export function buildSignature(
  secret: string,
  timestamp: string,
  body: SignatureBody,
): string {
  return `sha256=${createHmac("sha256", secret).update(signaturePayload(timestamp, body)).digest("hex")}`;
}

export function verifySignature(
  secret: string,
  timestamp: string,
  body: SignatureBody,
  signature: string,
  nowSeconds: number,
  maxSkewSeconds: number,
): boolean {
  const parsed = Number(timestamp);
  if (
    !Number.isSafeInteger(parsed) ||
    Math.abs(nowSeconds - parsed) > maxSkewSeconds
  )
    return false;
  const expected = Buffer.from(buildSignature(secret, timestamp, body));
  const received = Buffer.from(signature);
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}
