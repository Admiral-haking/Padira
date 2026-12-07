import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import { connectMongoose } from './mongoose';
import UserModel, { UserDocument } from '@/models/User';
import type { Permission, UserRole } from '@/types';
import { hasPermissionFromClaims } from '@/auth/access-control';
import { getAuthSessionTtlSeconds } from './session-config';

export { permissionsForRoles } from '@/auth/access-control';

export const AUTH_COOKIE_NAME = 'auth_token';

/** Claims persisted in the signed session cookie and re-used by API handlers. */
export interface AuthTokenPayload {
  sub: string;
  phone: string;
  roles: UserRole[];
  permissions?: Permission[];
  iat?: number;
  exp?: number;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Centralise secret lookup so every signer/verifier fails the same way when misconfigured. */
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set');
  }
  return secret;
}

/** Use an explicit override first, then env configuration, then a safe default. */
function getJwtTtlSeconds(override?: number): number {
  return getAuthSessionTtlSeconds(override);
}

/** Sign the minimal set of claims required to rehydrate the current user on later requests. */
export function signJwt(payload: AuthTokenPayload, ttlSeconds?: number): string {
  const secret = getJwtSecret();
  const expiresIn = getJwtTtlSeconds(ttlSeconds);
  return jwt.sign(payload, secret, { expiresIn });
}

/** Reject malformed/expired tokens and guarantee an object payload for downstream code. */
export function verifyJwt(token: string): AuthTokenPayload {
  const secret = getJwtSecret();
  const decoded = jwt.verify(token, secret);
  if (typeof decoded === 'string') {
    throw new Error('Invalid token payload');
  }
  return decoded as AuthTokenPayload;
}

/** Persist the signed session cookie with secure defaults appropriate for a first-party web app. */
export function setAuthCookie(response: NextResponse, token: string, ttlSeconds?: number): void {
  const maxAge = getJwtTtlSeconds(ttlSeconds);
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
    priority: 'high',
  });
}

/** Overwrite the auth cookie with an immediate expiry so browsers drop the session. */
export function clearAuthCookie(response: NextResponse): void {
  response.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: '',
    path: '/',
    maxAge: 0,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    priority: 'high',
  });
}

/** Best-effort auth extraction for routes that can behave differently for guests vs users. */
export function getAuth(req: NextRequest): AuthTokenPayload | null {
  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  try {
    return verifyJwt(token);
  } catch {
    return null;
  }
}

/** Strict auth gate for private routes: absence or invalidity is always a 401. */
export function requireAuth(req: NextRequest): AuthTokenPayload {
  const auth = getAuth(req);
  if (!auth) {
    throw new HttpError(401, 'Unauthorized');
  }
  return auth;
}

/** Permission checks merge role-derived grants with any explicit per-user permission overrides. */
export function hasPermission(
  user: Pick<UserDocument, 'roles' | 'permissions'>,
  perm: Permission,
): boolean {
  return hasPermissionFromClaims(user.roles ?? ['customer'], user.permissions ?? [], perm);
}

/**
 * Resolve the authenticated user from MongoDB before authorising a permission.
 * This avoids trusting stale claims forever and lets disabled/deleted users lose access immediately.
 */
export async function requirePermission(req: NextRequest, perm: Permission): Promise<UserDocument> {
  const auth = requireAuth(req);
  if (!Types.ObjectId.isValid(auth.sub)) {
    throw new HttpError(401, 'Unauthorized');
  }
  await connectMongoose();

  const user = await UserModel.findById(new Types.ObjectId(auth.sub)).exec();
  if (!user) {
    throw new HttpError(401, 'Unauthorized');
  }

  if (!hasPermission(user, perm)) {
    throw new HttpError(403, 'Forbidden');
  }

  return user;
}

/** Server-component helper for reading the raw auth cookie outside of a route handler. */
export async function getAuthCookieValue(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(AUTH_COOKIE_NAME)?.value;
}
