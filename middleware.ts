import { NextFetchEvent, NextRequest, NextResponse } from 'next/server';
import { jwtVerify, type JWTPayload } from 'jose';
import {
  DEVELOPER_ACCESS_COOKIE,
  getDeveloperAccessToken,
  isDeveloperPhone,
  isDeveloperProtectedPath,
} from './src/lib/developer-access';
import { getClientIp } from './src/lib/client-ip';
import { WMS_ENABLED } from './src/lib/feature-flags';
import { TOROB_CLID_COOKIE, TOROB_CLID_EXPIRY_MS } from './src/services/torob/constants';
import {
  ALL_PERMISSIONS,
  USER_ROLES,
  hasAdminAccessFromClaims,
  hasPermissionFromClaims,
} from './src/auth/access-control';
import { requiredSnappPermission } from './src/auth/snapp-permissions';
import type { Permission, UserRole } from './src/types';
import { padiraDisabledSystemForPath, padiraDisabledSystemMessage } from './src/config/padira';

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET is not set');
}

const secretKey = new TextEncoder().encode(JWT_SECRET);

interface AuthPayload extends JWTPayload {
  sub?: string;
  phone?: string;
  roles?: UserRole[];
  permissions?: Permission[];
}

const PUBLIC_WRITE_PATHS = new Set(['/api/offers/apply', '/api/transport/quote']);
const VALID_ROLES = new Set<UserRole>(USER_ROLES);
const VALID_PERMISSIONS = new Set<Permission>(ALL_PERMISSIONS);

interface AuthClaims {
  payload: AuthPayload;
  roles: UserRole[];
  tokenPerms: Permission[];
}

function requiredPermFor(pathname: string, method: string): Permission | null {
  const upper = method.toUpperCase();

  if (pathname.startsWith('/api/reviews') && upper === 'GET') {
    return 'orders:read';
  }

  if (pathname.startsWith('/api/admin/wms')) {
    if (upper === 'GET') return 'wms:read';
    if (
      upper === 'POST' &&
      (pathname === '/api/admin/wms/warehouses' || pathname === '/api/admin/wms/reconcile')
    ) {
      return 'wms:admin';
    }
    if (upper === 'POST' && pathname === '/api/admin/wms/pick-list') return 'wms:read';
    if (WRITE_METHODS.has(upper)) return 'wms:write';
  }

  if (pathname.startsWith('/api/holoo')) {
    if (upper === 'GET') return 'holoo:read';
    if (WRITE_METHODS.has(upper)) return 'holoo:write';
  }

  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(upper)) {
    return null;
  }

  if (PUBLIC_WRITE_PATHS.has(pathname)) {
    return null;
  }

  if (pathname.startsWith('/api/catalog/product-types')) return 'catalog:publish';
  if (pathname.startsWith('/api/catalog/products')) return 'products:write';
  if (pathname.startsWith('/api/catalog/categories')) return 'catalog:publish';
  if (pathname.startsWith('/api/admin/catalog/variants')) return 'products:write';
  if (pathname.startsWith('/api/admin/tracking')) return 'orders:write';

  if (pathname.startsWith('/api/blog/categories')) return 'catalog:publish';
  if (pathname.startsWith('/api/blog/posts')) return 'catalog:publish';
  if (pathname.startsWith('/api/pages')) return 'catalog:publish';

  if (pathname.startsWith('/api/seo/meta-overrides')) return 'catalog:publish';
  if (pathname.startsWith('/api/settings/site-info')) return 'users:write';
  if (pathname.startsWith('/api/settings/site-config')) return 'users:write';

  if (pathname.startsWith('/api/media/upload')) return 'media:write';
  if (pathname.startsWith('/api/ai')) return 'products:write';

  if (pathname.startsWith('/api/offers') && !pathname.startsWith('/api/offers/apply')) {
    return 'promotions:write';
  }

  if (pathname.startsWith('/api/transport') && !pathname.startsWith('/api/transport/quote')) {
    return 'orders:write';
  }

  if (pathname.startsWith('/api/vendors')) return 'products:write';
  if (pathname.startsWith('/api/invoices')) return 'orders:write';
  if (pathname.startsWith('/api/reviews')) return 'orders:write';
  // Digikala has both catalog mutations and order endpoints. The old blanket
  // orders:write gate blocked product transfers before their route-level
  // products:write check could run, so sellers with catalog access received a
  // misleading 403. Keep each surface aligned with its handler permission.
  if (pathname.startsWith('/api/digikala/orders')) return 'orders:write';
  if (pathname.startsWith('/api/digikala/auth')) return 'users:write';
  if (pathname.startsWith('/api/digikala')) return 'products:write';
  if (pathname.startsWith('/api/sync')) return 'orders:write';
  if (pathname.startsWith('/api/basalaam')) return 'orders:write';
  // `/api/snapppay/*` is the public product feed SnappPay's search crawler reads
  // and must not be caught by the Snapp Shop admin rule below — it carries its
  // own token check. Keep this ahead of the `/api/snapp` prefix test.
  if (pathname.startsWith('/api/snapppay')) return null;
  if (pathname.startsWith('/api/snapp')) return requiredSnappPermission(pathname, upper);
  return null;
}

function isPublic(pathname: string, method: string): boolean {
  const upper = method.toUpperCase();

  // AI integration routes authenticate with a dedicated machine credential in
  // the route handler, never with a browser session cookie.
  if (pathname.startsWith('/api/integrations/ai/v1/') && upper === 'GET') return true;

  // The embedded AI dashboard reads a server-side health projection. The
  // route performs the machine-credential check internally and must be
  // reachable without exposing that credential to the browser.
  if (pathname === '/api/ai-dashboard/health' && upper === 'GET') return true;
  if (pathname === '/api/ai-dashboard/overview' && upper === 'GET') return true;
  if (pathname === '/api/ai-dashboard/forecast' && upper === 'GET') return true;

  // Liveness probe for the deploy script and any uptime monitor. Returns only
  // ok/uptime/timestamp — no catalog, order or customer data. Must stay public:
  // without it the middleware default-denies and every readiness check 401s.
  if (pathname === '/api/health' && upper === 'GET') return true;

  if (pathname.startsWith('/api/auth/')) return true;

  if (pathname.startsWith('/api/reviews/verify') || pathname.startsWith('/api/reviews/submit')) {
    return true;
  }

  // First-party commerce telemetry is intentionally public: it is emitted by
  // guests before authentication. The route validates the event shape and
  // applies an IP rate limit; it never accepts customer or payment data.
  if (pathname === '/api/analytics/events' && upper === 'POST') return true;

  if (pathname.startsWith('/api/media/') && upper === 'GET') return true;
  if (pathname.startsWith('/api/slides') && upper === 'GET') return true;

  // SnappPay's search crawler reads this feed unauthenticated unless
  // SNAPPPAY_FEED_TOKEN is set, which the route itself enforces. It exposes only
  // catalog data the storefront already shows publicly.
  if (pathname.startsWith('/api/snapppay/') && upper === 'GET') return true;

  if (pathname.startsWith('/api/offers/apply') && (upper === 'GET' || upper === 'POST')) {
    return true;
  }

  if (pathname.startsWith('/api/transport/quote') && (upper === 'GET' || upper === 'POST')) {
    return true;
  }

  if (upper === 'GET') {
    if (pathname === '/api/search' || pathname.startsWith('/api/search/')) return true;
    if (pathname.startsWith('/api/blog/')) return true;
    if (pathname.startsWith('/api/pages')) return true;
    if (pathname.startsWith('/api/catalog/products')) return true;
    if (pathname.startsWith('/api/marketplace/products')) return true;
    if (pathname.startsWith('/api/catalog/categories')) return true;
    if (pathname.startsWith('/api/seo/meta-overrides')) return true;
    // Guests checking out need the active-carrier list; writes stay protected
    // via requiredPermFor (orders:write).
    if (pathname.startsWith('/api/transport')) return true;
  }

  if (pathname === '/api/me') return false;

  return false;
}

async function verifyToken(token: string): Promise<AuthPayload | null> {
  try {
    const { payload } = await jwtVerify<AuthPayload>(token, secretKey, {
      algorithms: ['HS256'],
    });

    return payload;
  } catch (error) {
    console.warn('JWT verification failed in middleware', error);
    return null;
  }
}

function parseClaimList<T extends string>(raw: unknown, validValues: Set<T>): T[] {
  const values =
    Array.isArray(raw) && raw.length > 0
      ? raw
      : typeof raw === 'string' && raw.length > 0
        ? raw.split(',')
        : [];

  return values
    .map((value) => String(value).trim())
    .filter((value): value is T => validValues.has(value as T));
}

async function getAuthClaims(req: NextRequest): Promise<AuthClaims | null> {
  const token = req.cookies.get('auth_token')?.value;

  if (!token) {
    return null;
  }

  const payload = await verifyToken(token);

  if (!payload || !payload.sub) {
    return null;
  }

  const roles = parseClaimList(payload.roles, VALID_ROLES);
  const tokenPerms = parseClaimList(payload.permissions, VALID_PERMISSIONS);

  return {
    payload,
    roles: roles.length > 0 ? roles : ['customer'],
    tokenPerms,
  };
}

function isAdminPagePath(pathname: string): boolean {
  // /kiosk is the in-store counter screen. It lives outside /admin so it renders
  // without the admin chrome, but it reads and writes customer data and must sit
  // behind the same sign-in.
  return (
    pathname === '/admin' ||
    pathname.startsWith('/admin/') ||
    pathname === '/kiosk' ||
    pathname.startsWith('/kiosk/')
  );
}

function redirectToAuth(req: NextRequest): NextResponse {
  const url = req.nextUrl.clone();
  const redirectTarget = `${req.nextUrl.pathname}${req.nextUrl.search}`;

  url.pathname = '/auth';
  url.search = '';
  url.searchParams.set('redirect', redirectTarget);

  return NextResponse.redirect(url);
}

const WRITE_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);
const SERVER_ACTION_ID_PATTERN = /^[a-f0-9]{40,64}$/i;

function hasInvalidServerActionHeader(req: NextRequest): boolean {
  const actionId = req.headers.get('next-action');

  return Boolean(actionId && !SERVER_ACTION_ID_PATTERN.test(actionId));
}

function isInternalSyncWorkerRequest(req: NextRequest): boolean {
  const pathname = req.nextUrl.pathname;
  if (
    !(pathname === '/api/digikala/become-seller' || pathname === '/api/digikala/product-creation')
  ) {
    return false;
  }

  const provided = req.headers.get('x-sync-worker-key')?.trim();
  const expected = process.env.SYNC_WORKER_CONTROL_API_KEY?.trim();
  return Boolean(provided && expected && provided === expected);
}

function captureTorobClidFromUrl(req: NextRequest): string | null {
  const clid = req.nextUrl.searchParams.get('torob_clid');
  if (!clid || clid.trim().length === 0) return null;
  return clid.trim();
}

function isValidTorobClid(value: string): boolean {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value.trim());
}

function entityFromPath(pathname: string): string {
  const [, api, first, second] = pathname.split('/');

  if (api !== 'api') return 'api';
  if (first === 'admin' && second) return `admin:${second}`;
  if (first === 'catalog' && second) return second.replace(/s$/, '');
  if (first === 'settings' && second) return `settings:${second}`;
  if (first === 'auth') return 'auth';

  return first || 'api';
}

function actionFromMethod(method: string): string {
  const upper = method.toUpperCase();

  if (upper === 'POST') return 'create';
  if (upper === 'PATCH' || upper === 'PUT') return 'update';
  if (upper === 'DELETE') return 'delete';

  return 'other';
}

function shouldAuditWrite(pathname: string, method: string): boolean {
  if (!WRITE_METHODS.has(method.toUpperCase())) return false;
  if (pathname.startsWith('/api/admin/audit-logs')) return false;
  if (pathname === '/api/auth/verify-code' || pathname === '/api/auth/logout') return false;
  if (pathname.startsWith('/api/payments')) return false;
  if (pathname.startsWith('/api/marketplace/')) return false;

  return pathname.startsWith('/api/');
}

function auditWriteRequest(
  req: NextRequest,
  payload: AuthPayload,
  roles: UserRole[],
  event: NextFetchEvent,
): void {
  const pathname = req.nextUrl.pathname;
  const method = req.method.toUpperCase();

  if (!shouldAuditWrite(pathname, method)) return;

  const ip = getClientIp(req);

  const auditBaseUrl = process.env.AUDIT_INTERNAL_URL || 'http://127.0.0.1:3000';
  const url = new URL('/api/admin/audit-logs/ingest', auditBaseUrl);

  event.waitUntil(
    fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-audit-ingest-secret': JWT_SECRET,
      },
      body: JSON.stringify({
        action: actionFromMethod(method),
        entity: entityFromPath(pathname),
        entityId: pathname.split('/').filter(Boolean).at(-1),
        summary: `${method} ${pathname}`,
        actor: {
          id: payload.sub,
          phone: payload.phone,
          roles,
        },
        route: pathname,
        method,
        ip,
        userAgent: req.headers.get('user-agent') ?? undefined,
        metadata: {
          query: Object.fromEntries(req.nextUrl.searchParams.entries()),
          generic: true,
        },
      }),
    }).catch((error: any) => {
      console.error('Failed to write generic audit log', {
        message: error?.message,
        cause: error?.cause,
        stack: error?.stack,
      });
    }),
  );
}

export async function middleware(req: NextRequest, event: NextFetchEvent): Promise<NextResponse> {
  const { pathname } = req.nextUrl;
  const method = req.method;

  const disabledSystem = padiraDisabledSystemForPath(pathname);
  if (disabledSystem) {
    const message = padiraDisabledSystemMessage(disabledSystem);
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'integration_disabled', system: disabledSystem, message },
        { status: 404 },
      );
    }
    return new NextResponse(message, { status: 404 });
  }

  if (
    !WMS_ENABLED &&
    (pathname === '/admin/wms' ||
      pathname.startsWith('/admin/wms/') ||
      pathname.startsWith('/api/admin/wms/'))
  ) {
    return new NextResponse('Warehouse module is currently disabled', { status: 404 });
  }

  if (hasInvalidServerActionHeader(req)) {
    return new NextResponse(null, { status: 400 });
  }

  const isDeveloperRoute = pathname === '/admin/developer' || isDeveloperProtectedPath(pathname);
  const pageAuth = isAdminPagePath(pathname) || isDeveloperRoute ? await getAuthClaims(req) : null;
  const hasDeveloperAccess =
    req.cookies.get(DEVELOPER_ACCESS_COOKIE)?.value === getDeveloperAccessToken() ||
    isDeveloperPhone(pageAuth?.payload.phone ?? '');

  if (isAdminPagePath(pathname)) {
    if (!pageAuth) {
      return redirectToAuth(req);
    }

    if (!hasAdminAccessFromClaims(pageAuth.roles, pageAuth.tokenPerms) && !hasDeveloperAccess) {
      return NextResponse.redirect(new URL('/access-denied', req.url));
    }
  }

  if (isDeveloperProtectedPath(pathname)) {
    if (!hasDeveloperAccess) {
      const url = req.nextUrl.clone();
      url.pathname = '/admin/developer';
      url.searchParams.set('next', pathname);
      return NextResponse.redirect(url);
    }
  }

  const torobClid = captureTorobClidFromUrl(req);

  if (torobClid && isValidTorobClid(torobClid)) {
    const existingCookie = req.cookies.get(TOROB_CLID_COOKIE)?.value;

    if (existingCookie !== torobClid) {
      const response = NextResponse.next();

      response.cookies.set(TOROB_CLID_COOKIE, torobClid, {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: Math.floor(TOROB_CLID_EXPIRY_MS / 1000),
      });

      return response;
    }
  }

  if (pathname === '/api/digikala/webhook' && (method === 'POST' || method === 'GET')) {
    return NextResponse.next();
  }

  // Bale delivers bot updates without a browser session cookie. Authentication
  // is performed by the bot token/config inside the webhook handler.
  if (pathname === '/api/bale/webhook' && method === 'POST') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/sync/metrics') && method === 'GET') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/sync')) {
    const syncApiKey = process.env.SYNC_API_KEY;

    if (syncApiKey && (req.headers.get('apiKey') ?? req.headers.get('x-api-key')) === syncApiKey) {
      return NextResponse.next();
    }
  }

  if (
    (pathname.startsWith('/api/marketplace/orders') ||
      pathname.startsWith('/api/marketplace/tracking')) &&
    method === 'POST'
  ) {
    const shopinoApiKey = process.env.SHOPINO_API_KEY;

    if (
      shopinoApiKey &&
      (req.headers.get('x-api-key') ?? req.headers.get('apiKey')) === shopinoApiKey
    ) {
      return NextResponse.next();
    }

    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!pathname.startsWith('/api')) {
    // Server components cannot read the current path, and the root layout needs
    // it to decide whether to render the storefront chrome (the kiosk must not).
    const headers = new Headers(req.headers);
    headers.set('x-pathname', pathname);
    return NextResponse.next({ request: { headers } });
  }

  if (pathname.startsWith('/api/admin/audit-logs/ingest')) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/torob')) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/azkivam/products') && method === 'GET') {
    return NextResponse.next();
  }

  // EXACT path only. `startsWith` also matched `/api/basalaam/webhookS` — the
  // ADMIN endpoint that creates and deletes webhooks on our Basalam account —
  // so the exemption meant for the public receiver was handing that away
  // unauthenticated. The receiver authenticates itself with BSL_WEBHOOK_SECRET.
  if (pathname === '/api/basalaam/webhook' && method === 'POST') {
    return NextResponse.next();
  }

  // Faratamas authenticates this public receiver with its HMAC signature.
  if (pathname === '/api/faratamas/webhook' && method === 'POST') {
    return NextResponse.next();
  }

  // Tapsi Shop sends vendor order notifications without a browser session.
  // The route performs constant-time token verification before journaling.
  if (pathname === '/api/tapsishop/webhook' && (method === 'POST' || method === 'GET')) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/payments')) {
    return NextResponse.next();
  }

  // The private worker calls these two catalog endpoints without a browser
  // session. Keep the same key check at the edge and again in each route.
  if (isInternalSyncWorkerRequest(req)) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/store/products') && method.toLowerCase() === 'get') {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/integrations/ai/v1/') && method === 'GET') {
    const response = NextResponse.next();
    const incoming = req.headers.get('x-request-id');
    response.headers.set(
      'x-request-id',
      incoming && incoming.length <= 128 ? incoming : crypto.randomUUID(),
    );
    return response;
  }

  // Codex MCP is a machine-to-machine endpoint. The route handler performs
  // bearer/HMAC verification, so do not send it through the browser-session
  // auth guard below. Keep this exact-path and method-scoped; neighbouring API
  // routes must remain protected by the normal admin/session boundary.
  if (pathname === '/api/mcp/codex' && ['GET', 'POST', 'DELETE'].includes(method.toUpperCase())) {
    return NextResponse.next();
  }

  if (isPublic(pathname, method)) {
    return NextResponse.next();
  }

  const auth = await getAuthClaims(req);

  if (!auth) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const needed = requiredPermFor(pathname, method);

  if (needed && !hasPermissionFromClaims(auth.roles, auth.tokenPerms, needed)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const headers = new Headers(req.headers);

  headers.set('x-user-id', String(auth.payload.sub));

  if (auth.payload.phone) {
    headers.set('x-user-phone', String(auth.payload.phone));
  }

  headers.set('x-user-roles', auth.roles.join(','));

  auditWriteRequest(req, auth.payload, auth.roles, event);

  return NextResponse.next({
    request: {
      headers,
    },
  });
}

export const config = {
  matcher: ['/api/:path*', '/admin/:path*', '/kiosk/:path*', '/kiosk'],
};
