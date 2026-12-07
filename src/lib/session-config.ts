export const DEFAULT_JWT_TTL_SECONDS = 3600;

/**
 * A value such as `36` is almost always a deployment-unit typo or a stale
 * PM2 environment override. Do not issue a session that expires while the
 * admin is importing a product.
 */
export const MIN_JWT_TTL_SECONDS = 300;

function isSafeTtl(value: number): boolean {
  return Number.isSafeInteger(value) && value >= MIN_JWT_TTL_SECONDS;
}

export function getAuthSessionTtlSeconds(override?: number): number {
  if (override !== undefined && isSafeTtl(override)) return override;

  const configured = Number(process.env.JWT_TTL_SECONDS ?? DEFAULT_JWT_TTL_SECONDS);
  return isSafeTtl(configured) ? configured : DEFAULT_JWT_TTL_SECONDS;
}
