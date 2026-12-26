'use server';

import Logo from '@/components/logo';
import { loadPublishedPages, loadSiteInfo } from '@/lib/cache';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Phone } from 'lucide-react';
import Link from 'next/link';
import Socials from '../components/socials';
import Enamad, { ZarinPalIcon } from '@/components/e-namad';
import { STORE_POLICY_ROUTES } from '@/content/torob-store-profile';
import { resolveStoreName } from '@/services/settings/storeName';

const QUICK_LINKS = [
  { label: 'فروشگاه', href: '/store' },
  { label: 'تازه‌رسیده‌ها', href: '/store?sort=newest' },
  { label: 'پیشنهادهای امروز', href: '/store?sort=discount' },
  { label: 'فروش ویژه', href: '/outlet' },
  {
    label: 'مواد اولیه',
    href: '/store?search=%D9%85%D9%88%D8%A7%D8%AF%20%D8%A7%D9%88%D9%84%DB%8C%D9%87',
  },
  { label: 'بلاگ', href: '/blog' },
  { label: 'مقایسه', href: '/compare' },
  { label: 'پیگیری سفارش', href: '/orders' },
];

const POLICY_LINKS = [
  { label: 'شرایط ارسال و تحویل', href: STORE_POLICY_ROUTES.shipping },
  { label: 'روش‌های پرداخت', href: STORE_POLICY_ROUTES.payment },
  { label: 'شرایط مرجوعی کالا', href: STORE_POLICY_ROUTES.returns },
] as const;

type FooterPhone = { label?: string | null; number: string };
type FooterAddress = { label?: string | null; address: string };

function FooterBrandColumn({
  bio,
  fallbackBio,
  compact = false,
}: {
  bio: string;
  fallbackBio: string;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact ? 'flex min-w-0 items-start gap-3' : 'flex min-w-0 flex-col items-start gap-3'
      }
    >
      <Logo size={compact ? 36 : 40} showName />
      <p
        className={`line-clamp-2 min-w-0 text-xs leading-[1.8] text-muted-foreground [overflow-wrap:anywhere] ${compact ? 'flex-1' : 'max-w-[440px]'}`}
      >
        {bio || fallbackBio}
      </p>
    </div>
  );
}

function FooterQuickLinks({
  showTitle = true,
  twoColumns = false,
}: { showTitle?: boolean; twoColumns?: boolean } = {}) {
  const linksClassName = twoColumns
    ? 'grid grid-cols-2 gap-x-3 gap-y-0.5'
    : 'grid grid-cols-1 gap-y-0.5';

  return (
    <>
      {/* عنوان ستون با وزن متوسط تا فوتر آرام و کم‌ارتفاع بماند. */}
      {showTitle ? (
        <h3 className="mb-2 text-sm font-semibold text-foreground">دسترسی سریع</h3>
      ) : null}
      <div className={linksClassName}>
        {QUICK_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="inline-flex min-h-[30px] min-w-0 items-center justify-start rounded-md text-right text-[13px] font-normal text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </>
  );
}

function TrustBadges({
  enamadCode,
  enamadLogoUrl,
  enamadLink,
  zarinLink,
}: {
  enamadCode?: unknown;
  enamadLogoUrl?: unknown;
  enamadLink?: unknown;
  zarinLink?: unknown;
}) {
  const exactEnamadCode = typeof enamadCode === 'string' && enamadCode.trim() ? enamadCode : null;
  const embeddedHref =
    exactEnamadCode?.match(/<a\b[^>]*href\s*=\s*["'](https?:\/\/[^"']+)["']/i)?.[1] ?? null;
  const enamadHref = (() => {
    const value =
      typeof enamadLink === 'string' && enamadLink.trim() ? enamadLink.trim() : embeddedHref;
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
    } catch {
      return null;
    }
  })();
  const enamadImageUrl =
    typeof enamadLogoUrl === 'string' && /^https?:\/\//i.test(enamadLogoUrl.trim())
      ? enamadLogoUrl.trim()
      : exactEnamadCode && /^https?:\/\//i.test(exactEnamadCode.trim())
        ? exactEnamadCode.trim()
        : null;
  const hasEnamad = Boolean(exactEnamadCode || enamadImageUrl || enamadHref);
  const zarinHref = (() => {
    if (typeof zarinLink !== 'string' || !zarinLink.trim()) return null;
    try {
      const url = new URL(zarinLink.trim());
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
    } catch {
      return null;
    }
  })();

  const badgeClassName =
    'inline-flex size-12 min-[1200px]:size-14 max-w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-muted p-1.5 [&_img]:block [&_img]:h-auto [&_img]:max-h-9 min-[1200px]:[&_img]:max-h-11 [&_img]:w-full [&_img]:object-contain [&_svg]:block [&_svg]:h-auto [&_svg]:max-h-9 min-[1200px]:[&_svg]:max-h-11 [&_svg]:w-full [&_svg]:object-contain';

  return (
    <div className="flex max-w-full flex-wrap items-center gap-2.5 pt-1">
      {hasEnamad ? (
        enamadHref ? (
          <a
            className={badgeClassName}
            href={enamadHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="نماد اعتماد الکترونیکی"
          >
            <Enamad className="size-9 text-foreground" />
          </a>
        ) : (
          <span className={badgeClassName} aria-label="نماد اعتماد الکترونیکی">
            <Enamad className="size-9 text-foreground" />
          </span>
        )
      ) : null}
      {zarinHref ? (
        <Button
          asChild
          variant="ghost"
          size="icon"
          className="size-12 min-[1200px]:size-14 rounded-lg bg-muted p-1.5"
        >
          <a
            href={zarinHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="درگاه پرداخت زرین‌پال"
          >
            <ZarinPalIcon className="size-9 min-[1200px]:size-10" />
          </a>
        </Button>
      ) : null}
    </div>
  );
}

/**
 * A column of stable policy and CMS pages. The operational policy links are
 * code-owned because Torob and customers need public URLs that do not depend
 * on an optional CMS record.
 */
async function FooterServiceLinks({
  showTitle = true,
  twoColumns = false,
}: { showTitle?: boolean; twoColumns?: boolean } = {}) {
  const pages = await loadPublishedPages();
  const policySlugs = new Set(Object.values(STORE_POLICY_ROUTES).map((route) => route.slice(1)));
  const cmsItems = (pages ?? [])
    .filter((item) => !policySlugs.has(String(item.slug)))
    .map((item) => ({ label: item.title, href: `/page/${item.slug}` }));
  const items = [...POLICY_LINKS, ...cmsItems].slice(0, 6);
  const linksClassName = twoColumns
    ? 'grid grid-cols-2 gap-x-3 gap-y-0.5'
    : 'grid grid-cols-1 gap-y-0.5';

  return (
    <>
      {showTitle ? (
        <h3 className="mb-2 text-sm font-semibold text-foreground">صفحه‌های فروشگاه</h3>
      ) : null}
      <div className={linksClassName}>
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="inline-flex min-h-[30px] min-w-0 items-center justify-start rounded-md text-right text-[13px] font-normal leading-5 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </>
  );
}

/**
 * Contact details, given more weight than a link column.
 *
 * The phone number is the thing a hesitant shopper looks for, so it is set at
 * heading size in `text.primary` rather than as one more grey line item.
 */
function FooterContactBlock({
  phones,
  addresses,
}: {
  phones: FooterPhone[];
  addresses: FooterAddress[];
}) {
  if (phones.length === 0 && addresses.length === 0) return null;

  return (
    <>
      <h3 className="mb-2 text-sm font-semibold text-foreground">تماس با ما</h3>
      <div className="space-y-2.5">
        {(phones ?? []).slice(0, 3).map((phone, index) => (
          <div key={`${phone.number}-${index}`} className="space-y-0.5">
            {phone.label ? <p className="text-xs text-muted-foreground">{phone.label}</p> : null}
            <a
              href={`tel:${phone.number.replace(/\s+/g, '')}`}
              dir="ltr"
              className="inline-flex text-[15px] font-semibold tracking-wide text-foreground [font-variant-numeric:tabular-nums] [unicode-bidi:isolate] hover:text-secondary"
            >
              {phone.number}
            </a>
          </div>
        ))}
        {(addresses ?? []).slice(0, 2).map((item, index) => (
          <p
            key={`${item.address}-${index}`}
            className="text-[11px] leading-[1.75] text-muted-foreground [overflow-wrap:anywhere]"
          >
            {item.label ? `${item.label}: ${item.address}` : item.address}
          </p>
        ))}
      </div>
    </>
  );
}

/**
 * App-download badges.
 *
 * Every entry is optional and read from site settings — the block disappears
 * entirely when none are configured. Hardcoding store links would put dead
 * buttons in the footer of a shop that has no app.
 */
function FooterApps({ cd }: { cd: Record<string, unknown> }) {
  const links = [
    { key: 'androidAppUrl', label: 'دریافت نسخهٔ اندروید' },
    { key: 'iosAppUrl', label: 'دریافت نسخهٔ iOS' },
    { key: 'appUrl', label: 'دانلود اپلیکیشن' },
  ]
    .map((item) => ({
      ...item,
      href: typeof cd[item.key] === 'string' ? String(cd[item.key]) : '',
    }))
    .filter((item) => item.href);

  if (links.length === 0) return null;

  return (
    <>
      <h3 className="mb-2 text-sm font-semibold text-foreground">اپلیکیشن</h3>
      <div className="flex flex-col gap-2">
        {links.map((item) => (
          <Button
            key={item.key}
            asChild
            variant="outline"
            className="h-auto justify-start py-2 text-[13px] font-medium"
          >
            <Link href={item.href}>{item.label}</Link>
          </Button>
        ))}
      </div>
    </>
  );
}

export default async function Footer() {
  const siteInfo = await loadSiteInfo();
  const appName = await resolveStoreName();
  const addresses = siteInfo?.addresses ?? [];
  const phones = siteInfo?.phones ?? [];
  const bio = siteInfo?.bio ?? siteInfo?.description ?? '';
  const fallbackBio = `${appName}؛ فروشگاه تخصصی مواد اولیه، ابزار و ملزومات قنادی با ارسال مطمئن و پشتیبانی پاسخ‌گو.`;
  const socials = siteInfo?.socials ?? [];
  const cd = siteInfo?.customData ?? {};
  const enamadCode = cd.enamad;
  const enamadLogoUrl = cd.enamadLogoUrl;
  const enamadLink = cd.enamadLink;
  const hasTrustBadges = [enamadCode, enamadLogoUrl, enamadLink, cd.zarinLink].some(
    (value) => typeof value === 'string' && value.trim().length > 0,
  );
  const hasApps = ['androidAppUrl', 'iosAppUrl', 'appUrl'].some(
    (key) => typeof cd[key] === 'string' && String(cd[key]).trim().length > 0,
  );
  const hasContactArea = phones.length > 0 || addresses.length > 0 || hasApps;

  return (
    <footer className="relative border-t border-border bg-muted/30 text-foreground">
      <div className="px-3 pt-4 pb-[calc(60px+env(safe-area-inset-bottom))] min-[1200px]:hidden">
        <div className="mx-auto max-w-[640px] overflow-hidden rounded-xl border border-border bg-background px-4">
          <section className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-semibold">پشتیبانی {appName}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">هفت روز هفته، ۲۴ ساعته</p>
            </div>
            {phones[0] ? (
              <Button
                asChild
                variant="ghost"
                className="h-9 shrink-0 gap-2 rounded-full bg-secondary/20 px-3 text-xs text-foreground hover:bg-secondary/30 hover:text-foreground"
              >
                <a href={`tel:${phones[0].number.replace(/\s+/g, '')}`}>
                  <Phone size={15} aria-hidden="true" />
                  تماس
                </a>
              </Button>
            ) : null}
          </section>

          <div className="border-y border-border">
            <Accordion type="multiple" className="divide-y divide-border">
              <AccordionItem value="quick-links" className="border-0">
                <AccordionTrigger className="min-h-11 py-2 text-sm font-semibold hover:no-underline">
                  دسترسی سریع
                </AccordionTrigger>
                <AccordionContent className="pb-3">
                  <FooterQuickLinks showTitle={false} twoColumns />
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="service-links" className="border-0">
                <AccordionTrigger className="min-h-11 py-2 text-sm font-semibold hover:no-underline">
                  صفحه‌های فروشگاه
                </AccordionTrigger>
                <AccordionContent className="pb-3">
                  <FooterServiceLinks showTitle={false} twoColumns />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>

          <section className="space-y-2 py-3">
            <FooterBrandColumn bio={bio} fallbackBio={fallbackBio} compact />
            {socials.length > 0 ? <Socials links={socials} /> : null}
            {hasTrustBadges ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <h3 className="text-xs font-semibold text-foreground">نشان‌های اعتماد</h3>
                <TrustBadges
                  enamadCode={enamadCode}
                  enamadLogoUrl={enamadLogoUrl}
                  enamadLink={enamadLink}
                  zarinLink={cd.zarinLink}
                />
              </div>
            ) : null}
          </section>
        </div>

        <div className="mx-auto mt-3 flex max-w-[640px] justify-between gap-2 px-1 text-[10px] text-muted-foreground">
          <span>
            © {new Date().getFullYear()} {appName}
          </span>
          <span>
            طراحی و توسعه{' '}
            <Link href="https://hippogriff.ir/fa" className="text-inherit">
              هیپوگریف
            </Link>
          </span>
        </div>
      </div>

      <div className="hidden min-[1200px]:block">
        <div className="mx-auto grid max-w-[1320px] grid-cols-12 items-start gap-8 px-6 py-7">
          <div className="col-span-4 min-w-0">
            <FooterBrandColumn bio={bio} fallbackBio={fallbackBio} />
            {socials.length > 0 ? (
              <div className="mt-4">
                <Socials links={socials} />
              </div>
            ) : null}
            {hasTrustBadges ? (
              <div className="mt-4">
                <h3 className="mb-2 text-xs font-semibold text-foreground">نشان‌های اعتماد</h3>
                <TrustBadges
                  enamadCode={enamadCode}
                  enamadLogoUrl={enamadLogoUrl}
                  enamadLink={enamadLink}
                  zarinLink={cd.zarinLink}
                />
              </div>
            ) : null}
          </div>

          <div className={hasContactArea ? 'col-span-2 min-w-0' : 'col-span-4 min-w-0'}>
            <FooterQuickLinks twoColumns={!hasContactArea} />
          </div>

          <div className={hasContactArea ? 'col-span-3 min-w-0' : 'col-span-4 min-w-0'}>
            <FooterServiceLinks twoColumns={!hasContactArea} />
          </div>

          {hasContactArea ? (
            <div className="col-span-3 min-w-0">
              <FooterContactBlock phones={phones} addresses={addresses} />
              {hasApps ? (
                <div className="mt-4">
                  <FooterApps cd={cd} />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="border-t border-border bg-background/70">
          <div className="mx-auto flex min-h-11 max-w-[1320px] items-center justify-between gap-2 px-6 text-xs text-muted-foreground">
            <span>
              © {new Date().getFullYear()} {appName}
            </span>
            <span>
              طراحی و توسعه در{' '}
              <Link href="https://hippogriff.ir/fa" className="text-inherit">
                هیپوگریف
              </Link>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
