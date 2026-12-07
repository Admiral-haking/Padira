import AdminLayoutWrapper from '@/layout/admin/admin-layout-wrapper';
import NumberInputWheelGuard from '@/components/number-input-wheel-guard';
import type { ReactNode } from 'react';

/**
 * Admin is never static.
 *
 * Every page under /admin is an auth-gated client view, so prerendering one
 * produces nothing cacheable — but it still runs the root layout's
 * `generateMetadata`, and that calls `loadSiteInfo()`, which opens Mongo. That
 * turned ~59 admin routes into build-time database queries whose only output was
 * a <title>. On 2026-08-31 it also turned a dead database into a failed build:
 * the export died on /admin/error-logs with a bare MongooseServerSelectionError.
 *
 * Storefront routes still hit Mongo during the build, and should — their HTML
 * genuinely depends on catalog data. Admin's does not.
 */
export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <AdminLayoutWrapper>
      <NumberInputWheelGuard />
      {children}
    </AdminLayoutWrapper>
  );
}
