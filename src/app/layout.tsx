import type { Metadata } from 'next';
import '@/styles/tailwind.css';
import { headers } from 'next/headers';
import { resolveStoreName } from '@/services/settings/storeName';
import AppTheme, { defaultFont } from '@/theme';
import CartProvider from '@/components/cart/CartProvider';
import { AuthProvider, LoginProvider, LoginDialogProvider } from '@/auth';
import { Toaster } from 'sonner';
import { loadSiteInfo } from '@/lib/cache';
import { resolveSiteBaseUrl, buildMediaUrl } from '@/seo/utils/url';
import JsonLd from '@/components/seo/json-ld';
import DeferredClientEffects from '@/components/deferred-client-effects';
import { isCustomerMonitoringEnabled } from '@/services/settings/settingsService';
import HelpCenterWidget from '@/components/help/help-center-widget';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';

// Takes the resolved store name rather than baking one in: this file exists in
// both repos, so a literal brand here becomes the wrong shop's description the
// moment the file is copied across — which is how this class of bug started.
const buildDefaultDescription = (storeName: string) =>
  `${storeName}؛ ${PADIRA_DEMO_COPY.footer.bio}`;

// Google renders ~60 chars of <title> and ~160 of meta description; social cards
// clip far earlier, around 110. Kept in sync with services/seo/metadataGenerator.
const TITLE_MAX = 60;
const DESC_MAX = 160;
const OG_DESC_MAX = 110;

/**
 * Trim without cutting a word in half.
 *
 * The root layout builds its own title and description instead of going through
 * `generatePageMetadata`, so it never inherited that module's clamping — an
 * operator-entered site description of any length shipped verbatim into every
 * `og:description` on the site.
 */
function clampText(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd();
}

/** Social-card clamp: prefer a sentence boundary so a card never ends mid-thought. */
function clampSocialText(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSentence = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('؟ '),
    slice.lastIndexOf('؛ '),
  );
  if (lastSentence > max * 0.5) return slice.slice(0, lastSentence + 1);
  return `${clampText(text, max - 1)}…`;
}

export async function generateMetadata(): Promise<Metadata> {
  const info = await loadSiteInfo();
  // Resolved, never a literal: both stores run this file, so a hard-coded brand
  // here labels the wrong shop the moment `appName` is unset in site settings.
  const appName = await resolveStoreName();
  const title = clampText(`${appName} | فروشگاه اینترنتی لوازم قنادی`, TITLE_MAX);
  const rawDescription = info?.description?.trim() || buildDefaultDescription(appName);
  const description = clampText(rawDescription, DESC_MAX);
  // Clamped from the raw text rather than from `description`, so a long value is
  // cut once instead of twice.
  const socialDescription = clampSocialText(rawDescription, OG_DESC_MAX);
  const base = resolveSiteBaseUrl();
  const logoId = info?.logo?.thumbId ?? info?.logo?.mobileId ?? info?.logo?.originalId;
  const logoUrl = logoId ? buildMediaUrl(String(logoId), base ?? undefined) : undefined;

  const metadata: Metadata = {
    title: {
      default: title,
      template: `%s | ${appName}`,
    },
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-video-preview': -1,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    openGraph: {
      title,
      description: socialDescription,
      // The brand alone. `og:site_name` labels the publisher, so putting the full
      // marketing title here made cards read "پادیرا | فروشگاه … — پادیرا | فروشگاه …".
      siteName: appName,
      url: base?.toString(),
      images: logoUrl ? [{ url: logoUrl, alt: title }] : undefined,
      locale: 'fa_IR',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: socialDescription,
      images: logoUrl ? [logoUrl] : undefined,
    },
    other: {
      // Installed-app name (PWA / Windows tiles): the brand, not a sentence.
      'application-name': appName,
    },
  };

  if (base) {
    metadata.metadataBase = base;
  }

  return metadata;
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [info, customerMonitoringEnabled, requestHeaders] = await Promise.all([
    loadSiteInfo(),
    isCustomerMonitoringEnabled(),
    headers(),
  ]);
  const isKiosk = (requestHeaders.get('x-pathname') ?? '').startsWith('/kiosk');
  const baseUrlObj = resolveSiteBaseUrl();
  const baseUrl = (baseUrlObj?.toString() || 'http://62.3.41.87').replace(/\/+$/, '');

  const logoField = info?.logo;
  const logoId = logoField
    ? String(logoField.thumbId ?? logoField.mobileId ?? logoField.originalId ?? '')
    : '';
  const logoSrc = logoId ? `/api/media/${logoId}` : null;
  const appName = info?.appName?.trim() || (await resolveStoreName());
  const description = info?.description?.trim() || buildDefaultDescription(appName);
  const absoluteLogoUrl = logoId ? buildMediaUrl(logoId, baseUrlObj ?? undefined) : undefined;

  // Social profile URLs feed schema.org `sameAs`, which lets Google connect the
  // store's site to its social accounts (a Knowledge Panel signal).
  const socialUrls = (info?.socials ?? [])
    .map((s) => (typeof s?.url === 'string' ? s.url.trim() : ''))
    .filter(Boolean);
  const firstPhone = info?.phones?.find((p) => typeof p?.number === 'string' && p.number.trim());

  const organizationJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: appName,
    url: baseUrl,
    ...(description ? { description } : {}),
    ...(absoluteLogoUrl ? { logo: absoluteLogoUrl } : {}),
    ...(socialUrls.length ? { sameAs: socialUrls } : {}),
    ...(firstPhone
      ? {
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: firstPhone.number,
            contactType: 'customer service',
            areaServed: 'IR',
          },
        }
      : {}),
  };

  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>{logoSrc && <link rel="icon" href={logoSrc} />}</head>
      <body className={defaultFont.variable} style={{ margin: 0, padding: 0 }}>
        {/* Minimal fallback for crawlers/browsers with JS disabled (SEO audit item). */}
        <noscript>
          <div style={{ padding: 16, textAlign: 'center', fontFamily: 'inherit' }}>
            برای استفاده کامل از {appName} لطفاً JavaScript مرورگر خود را فعال کنید. می‌توانید
            کالاها را از طریق نقشه سایت مرور کنید.
          </div>
        </noscript>
        {/* JSON-LD Structured Data for AI/SEO */}
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            name: appName,
            description: description,
            url: baseUrl,
            potentialAction: {
              '@type': 'SearchAction',
              target: {
                '@type': 'EntryPoint',
                urlTemplate: `${baseUrl}/search?q={search_term_string}`,
              },
              'query-input': 'required name=search_term_string',
            },
          }}
        />
        {/* Organization schema — logo + social profiles (sameAs) for the brand
            Knowledge Panel. */}
        <JsonLd data={organizationJsonLd} />

        {/* The emotion cache (SSR style extraction + RTL) lives inside AppTheme. */}
        <AppTheme>
          <AuthProvider>
            <LoginProvider>
              <LoginDialogProvider>
                {/* The storefront shell (header, mega menu, footer) lives in
                    `(public)/layout.tsx`, not here. This is the ROOT layout, so
                    wrapping children in it painted the shop header and footer on
                    top of every admin screen too. Providers stay global — admin
                    needs auth and toasts — but chrome does not. */}
                <CartProvider>{children}</CartProvider>
                <HelpCenterWidget />
                <Toaster
                  position="top-right"
                  richColors
                  closeButton
                  duration={5000}
                  toastOptions={{
                    style: { borderRadius: 12, padding: '12px 14px', minWidth: 320 },
                  }}
                />
              </LoginDialogProvider>
            </LoginProvider>
          </AuthProvider>
        </AppTheme>

        {/* Non-critical browser-only effects mount after idle to protect LCP/TBT. */}
        {isKiosk ? null : (
          <DeferredClientEffects customerMonitoringEnabled={customerMonitoringEnabled} />
        )}
      </body>
    </html>
  );
}
