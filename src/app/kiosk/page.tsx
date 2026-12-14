import type { Metadata, Viewport } from 'next';

import { loadSiteConfig, loadSiteInfo } from '@/lib/cache';
import { resolveStoreName } from '@/services/settings/storeName';
import KioskView from '@/views/admin/kiosk';
import '@/views/admin/kiosk/kiosk.css';

const DEFAULT_MESSAGE = 'شماره‌تان را وارد کنید تا از تخفیف‌ها باخبر شوید';
const DEFAULT_EXIT_CODE = '1213';

export const metadata: Metadata = {
  title: 'شماره‌گیر حضوری',
  robots: { index: false, follow: false },
};

/**
 * Pins the viewport so a customer cannot pinch- or double-tap-zoom the counter
 * tablet out of shape. `viewport-fit: cover` lets the fixed overlay reach under
 * the notch/home indicator instead of leaving bands of the page behind it.
 */
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

function readSetting(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Lives at /kiosk rather than under /admin so it renders without the admin
 * header, sidebar and footer — the customer sees only the pad. Middleware still
 * gates it behind the same sign-in as /admin.
 */
export default async function Page() {
  const [info, config, appName] = await Promise.all([
    loadSiteInfo(),
    loadSiteConfig(),
    resolveStoreName(),
  ]);

  const values =
    config?.values && typeof config.values === 'object'
      ? (config.values as Record<string, unknown>)
      : {};

  const logoId = info?.logo?.thumbId ?? info?.logo?.mobileId ?? info?.logo?.originalId;

  return (
    <KioskView
      appName={appName}
      logoUrl={logoId ? `/api/media/${logoId.toString()}` : null}
      message={readSetting(values, 'kioskMessage') || DEFAULT_MESSAGE}
      exitCode={readSetting(values, 'kioskExitCode') || DEFAULT_EXIT_CODE}
    />
  );
}
