import type { AuthUser } from '@/auth/types';
import type { Permission } from '@/types';
import {
  hasAdminAccessFromClaims,
  hasPermissionFromClaims,
  permissionsForRoles,
} from './access-control';

export { permissionsForRoles };

export function userHasPermission(
  user: AuthUser | null | undefined,
  permission: Permission,
): boolean {
  if (!user) {
    return false;
  }
  return hasPermissionFromClaims(user.roles ?? [], user.permissions ?? [], permission);
}

export function userHasAdminAccess(user: AuthUser | null | undefined): boolean {
  if (!user) {
    return false;
  }
  return hasAdminAccessFromClaims(user.roles ?? [], user.permissions ?? []);
}
