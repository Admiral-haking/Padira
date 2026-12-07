import type { Permission, UserRole } from '@/types';

export const USER_ROLES = [
  'admin',
  'manager',
  'staff',
  'customer',
] as const satisfies readonly UserRole[];

export const ALL_PERMISSIONS = [
  'users:read',
  'users:write',
  'media:read',
  'media:write',
  'media:read:all',
  'products:read',
  'products:write',
  'orders:read',
  'orders:write',
  'accounting:read',
  'accounting:write',
  'accounting:admin',
  'holoo:read',
  'holoo:write',
  'promotions:write',
  'catalog:publish',
  'wms:read',
  'wms:write',
  'wms:admin',
  'integrations:admin',
  'voice:read',
  'voice:call',
  'voice:recordings',
  'voice:manage',
  'voice:routing',
  'ai:commerce:read',
  'ai:commerce:write',
] as const satisfies readonly Permission[];

export const ROLE_PERMISSION_MAP = {
  admin: ALL_PERMISSIONS,
  manager: ALL_PERMISSIONS.filter((perm) => perm !== 'users:write'),
  staff: ['products:read', 'orders:read', 'media:read', 'media:write', 'wms:read', 'wms:write'],
  customer: ['media:read', 'orders:read', 'orders:write'],
} as const satisfies Record<UserRole, readonly Permission[]>;

export function permissionsForRoles(roles: readonly UserRole[] = []): Set<Permission> {
  const perms = new Set<Permission>();
  roles.forEach((role) => {
    const mapped = ROLE_PERMISSION_MAP[role] ?? [];
    mapped.forEach((perm) => perms.add(perm));
  });
  return perms;
}

export function hasPermissionFromClaims(
  roles: readonly UserRole[] = [],
  explicitPermissions: readonly Permission[] = [],
  permission: Permission,
): boolean {
  const rolePerms = permissionsForRoles(roles);
  return rolePerms.has(permission) || explicitPermissions.includes(permission);
}

export function hasAdminAccessFromClaims(
  roles: readonly UserRole[] = [],
  explicitPermissions: readonly Permission[] = [],
): boolean {
  return (
    roles.some((role) => role !== 'customer') ||
    hasPermissionFromClaims(roles, explicitPermissions, 'users:read') ||
    hasPermissionFromClaims(roles, explicitPermissions, 'users:write')
  );
}
