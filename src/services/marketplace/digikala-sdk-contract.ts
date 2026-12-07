import { Schemas } from 'digikala/schemas';

type DigikalaSdkMutationInput = {
  method: string;
  path: string;
  body?: unknown;
};

export type DigikalaSdkValidationIssue = {
  path: string;
  message: string;
};

export type DigikalaSdkValidationResult = {
  valid: boolean;
  issues: DigikalaSdkValidationIssue[];
};

function issuesFrom(error: { issues?: Array<{ path?: PropertyKey[]; message: string }> }) {
  return (error.issues ?? []).map((issue) => ({
    path: issue.path?.map(String).join('.') || 'request',
    message: issue.message,
  }));
}

/**
 * Validates the raw payloads used by the existing Digikala adapter with the
 * published SDK schemas. The adapter remains responsible for auth, pacing,
 * cache/coalescing, retries and provider-envelope handling.
 */
export function validateDigikalaSdkMutation(
  input: DigikalaSdkMutationInput,
): DigikalaSdkValidationResult {
  const method = input.method.toUpperCase();
  const path = input.path.replace(/\/+$/, '');
  const body = input.body && typeof input.body === 'object' ? input.body : {};
  const variantMatch = path.match(/\/variants\/(\d+)(?:\/([^/]+))?$/);
  const variantId = variantMatch ? Number(variantMatch[1]) : undefined;
  const operation = variantMatch?.[2];

  if (method === 'PATCH' && variantId && operation === 'seller-stock') {
    const result = Schemas.Variants.updateStock.safeParse({
      variantId,
      sellerStock: (body as Record<string, unknown>).seller_stock,
    });
    return result.success
      ? { valid: true, issues: [] }
      : { valid: false, issues: issuesFrom(result.error) };
  }

  if (method === 'PUT' && variantId && operation === 'activation') {
    const result = Schemas.Variants.updateActivation.safeParse({
      variantId,
      activation: (body as Record<string, unknown>).activation,
    });
    return result.success
      ? { valid: true, issues: [] }
      : { valid: false, issues: issuesFrom(result.error) };
  }

  return { valid: true, issues: [] };
}
