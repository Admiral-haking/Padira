import { describe, expect, it } from 'vitest';

import {
  ALL_PERMISSIONS,
  hasAdminAccessFromClaims,
  hasPermissionFromClaims,
  permissionsForRoles,
} from '@/auth/access-control';

describe('auth access-control', () => {
  it('keeps WMS permissions in the shared permission registry', () => {
    expect(ALL_PERMISSIONS).toEqual(
      expect.arrayContaining([
        'wms:read',
        'wms:write',
        'wms:admin',
        'holoo:read',
        'holoo:write',
        'accounting:read',
        'accounting:write',
        'accounting:admin',
      ]),
    );
  });

  it('derives permissions consistently from roles and explicit claims', () => {
    expect(permissionsForRoles(['admin']).size).toBe(ALL_PERMISSIONS.length);
    expect(hasPermissionFromClaims(['staff'], [], 'wms:write')).toBe(true);
    expect(hasPermissionFromClaims(['staff'], [], 'wms:admin')).toBe(false);
    expect(hasPermissionFromClaims(['staff'], [], 'holoo:read')).toBe(false);
    expect(hasPermissionFromClaims(['staff'], [], 'accounting:read')).toBe(false);
    expect(hasPermissionFromClaims(['customer'], [], 'accounting:read')).toBe(false);
    expect(hasPermissionFromClaims(['manager'], [], 'accounting:read')).toBe(true);
    expect(hasPermissionFromClaims(['manager'], [], 'integrations:admin')).toBe(true);
    expect(hasPermissionFromClaims(['staff'], [], 'integrations:admin')).toBe(false);
    expect(hasPermissionFromClaims(['customer'], [], 'integrations:admin')).toBe(false);
    expect(hasPermissionFromClaims(['customer'], ['wms:read'], 'wms:read')).toBe(true);
  });

  it('matches admin page access to non-customer roles or explicit admin permissions', () => {
    expect(hasAdminAccessFromClaims(['manager'], [])).toBe(true);
    expect(hasAdminAccessFromClaims(['customer'], [])).toBe(false);
    expect(hasAdminAccessFromClaims(['customer'], ['users:read'])).toBe(true);
  });
});
