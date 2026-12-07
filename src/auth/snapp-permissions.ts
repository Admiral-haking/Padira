import type { Permission } from '@/types';

const WRITE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

/**
 * Keep the edge permission gate aligned with the permission checked by each
 * SnappShop route. Credential registration and product reconciliation are
 * product operations; shipment mutations are order operations.
 */
export function requiredSnappPermission(pathname: string, method: string): Permission | null {
  const upper = method.toUpperCase();
  if (!WRITE_METHODS.has(upper)) return null;

  if (pathname === '/api/snapp/auth' || pathname.endsWith('/reconcile')) {
    return 'products:write';
  }

  if (pathname.includes('/orders/')) return 'orders:write';

  // Fail closed for any future SnappShop mutation until its route declares a
  // more specific permission.
  return 'products:write';
}
