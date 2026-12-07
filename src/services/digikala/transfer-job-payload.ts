export type DigikalaTransferJobPayloadInput = {
  siteBaseUrl: string;
  targetVendorId: string;
  productId: string;
  variants: unknown[];
  packageDimensions?: Record<string, unknown>;
  sourceSnapshotId?: string;
  sourceFingerprint?: string;
};

export function resolveDigikalaTransferSiteBaseUrl(
  requestOrigin: string,
  configuredUrl: string,
): string {
  try {
    const url = new URL(configuredUrl);
    const staleLoopback =
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      ['301', '3010'].includes(url.port);
    if ((url.protocol === 'http:' || url.protocol === 'https:') && !staleLoopback)
      return url.toString().replace(/\/$/, '');
  } catch {
    // Use the request origin when the deployment has no canonical site URL.
  }
  try {
    const origin = new URL(requestOrigin);
    const staleLoopback =
      ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname) &&
      ['301', '3010'].includes(origin.port);
    return staleLoopback ? '' : origin.toString().replace(/\/$/, '');
  } catch {
    return '';
  }
}

export function buildDigikalaTransferJobPayload(
  input: DigikalaTransferJobPayloadInput,
): DigikalaTransferJobPayloadInput {
  return {
    siteBaseUrl: input.siteBaseUrl.replace(/\/$/, ''),
    targetVendorId: input.targetVendorId,
    productId: input.productId,
    variants: input.variants,
    ...(input.packageDimensions ? { packageDimensions: input.packageDimensions } : {}),
    ...(input.sourceSnapshotId ? { sourceSnapshotId: input.sourceSnapshotId } : {}),
    ...(input.sourceFingerprint ? { sourceFingerprint: input.sourceFingerprint } : {}),
  };
}
