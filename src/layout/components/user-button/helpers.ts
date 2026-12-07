import type { AuthUser } from '@/auth';

/** True when the user has any role beyond a plain customer (shows admin entry). */
export function hasElevatedRole(user: AuthUser | null | undefined): boolean {
  if (!user?.roles?.length) {
    return false;
  }
  return user.roles.some((role) => role !== 'customer');
}

/** Full name, falling back to a friendly default. */
export function getDisplayName(user: AuthUser): string {
  return `${user.fname ?? ''} ${user.lname ?? ''}`.trim() || 'کاربر عزیز';
}

/** Single-character avatar initial derived from name, else last phone digit. */
export function getInitials(user: AuthUser | null | undefined): string | null {
  if (!user) {
    return null;
  }
  const candidate = `${user.fname ?? ''} ${user.lname ?? ''}`.trim();
  if (candidate) {
    return candidate.charAt(0).toUpperCase();
  }
  if (user.phone) {
    const digits = user.phone.replace(/\D/g, '');
    if (digits) {
      return digits.charAt(digits.length - 1);
    }
  }
  return null;
}

/** Media URL for an avatar thumbnail, or empty string when none. */
export function getAvatarSrc(user: AuthUser): string {
  return user.avatar ? `/api/media/${user.avatar.thumbId}?w=48` : '';
}
