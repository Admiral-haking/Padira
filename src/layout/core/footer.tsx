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

function FooterBrandColumn({ bio, fallbackBio }: { bio: string; fallbackBio: string }) {
  return (
    <div className="flex flex-col items-stretch gap-5 md:items-start">
      <div className="inline-flex w-fit max-w-full rounded-xl border border-border bg-muted p-2.5 [&_a]:text-inherit">
        <Logo size={48} showName />
      </div>
      {/*
        One compact paragraph, clamped to two lines. `bio` is operator-entered and has
        no length limit, so an over-long value used to stretch this column far
        past the link columns beside it. The clamp caps the damage without
        truncating the stored value.
      */}
      <p className="line-clamp-2 max-w-[460px] text-xs leading-[1.8] text-muted-foreground [overflow-wrap:anywhere]">
        {bio || fallbackBio}
      </p>
    </div>
  );
}

function FooterQuickLinks({ showTitle = true }: { showTitle?: boolean } = {}) {
  return (
    <>
      {/* عنوان ستون با وزن متوسط تا فوتر آرام و کم‌ارتفاع بماند. */}
      {showTitle ? (
        <h3 className="mb-2 text-sm font-semibold text-foreground">دسترسی سریع</h3>
      ) : null}
      <div className="grid grid-cols-2 gap-0.5 sm:grid-cols-1">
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
  const officialGhalbEnamadCode = `<a referrerpolicy='origin' target='_blank' href='https://trustseal.enamad.ir/?id=646915&Code=v64cvBncsm6yLoVWsUcpvPP9gLdKSdeo'><img referrerpolicy='origin' src='https://trustseal.enamad.ir/logo.aspx?id=646915&Code=v64cvBncsm6yLoVWsUcpvPP9gLdKSdeo' alt='نماد اعتماد الکترونیکی پادیرا' style='cursor:pointer' code='v64cvBncsm6yLoVWsUcpvPP9gLdKSdeo'></a>`;
  const exactEnamadCode =
    officialGhalbEnamadCode ||
    (typeof enamadCode === 'string' && enamadCode.trim() ? enamadCode : null);
  const enamadHref =
    typeof enamadLink === 'string' && /^https?:\/\//i.test(enamadLink.trim())
      ? enamadLink.trim()
      : null;
  const enamadImageUrl =
    typeof enamadLogoUrl === 'string' && /^https?:\/\//i.test(enamadLogoUrl.trim())
      ? enamadLogoUrl.trim()
      : exactEnamadCode && /^https?:\/\//i.test(exactEnamadCode.trim())
        ? exactEnamadCode.trim()
        : null;
  const enamadHtml = exactEnamadCode?.includes('<') ? exactEnamadCode : null;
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
    'inline-flex size-16 max-w-full items-center justify-center overflow-hidden rounded-lg border border-border bg-muted p-2 [&_img]:block [&_img]:h-auto [&_img]:max-h-[58px] [&_img]:w-full [&_img]:object-contain [&_svg]:block [&_svg]:h-auto [&_svg]:max-h-[58px] [&_svg]:w-full [&_svg]:object-contain';

  return (
    <div className="flex max-w-full flex-wrap items-center gap-2.5 pt-1">
      <Button asChild variant="ghost" size="icon" className="size-16 rounded-lg bg-muted p-2">
        <a
          href="https://emalls.ir/Shop/72297/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="نشان اعتباری ایمالز"
        >
          <img
            width={58}
            height={86}
            className="block h-auto max-h-[58px] w-auto max-w-[52px]"
            alt=""
            referrerPolicy="origin"
            src="/neshan"
            loading="lazy"
          />
        </a>
      </Button>
      {enamadHtml ? (
        enamadHref ? (
          <a
            className={badgeClassName}
            href={enamadHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="نماد اعتماد الکترونیکی"
            dangerouslySetInnerHTML={{ __html: enamadHtml }}
          />
        ) : (
          <span
            className={badgeClassName}
            aria-label="نماد اعتماد الکترونیکی"
            dangerouslySetInnerHTML={{ __html: enamadHtml }}
          />
        )
      ) : enamadImageUrl ? (
        enamadHref ? (
          <a
            className={badgeClassName}
            href={enamadHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="نماد اعتماد الکترونیکی"
          >
            <img
              src={
                typeof enamadLogoUrl === 'string' && /^https?:\/\//i.test(enamadLogoUrl.trim())
                  ? '/enamad'
                  : enamadImageUrl
              }
              alt="نماد اعتماد الکترونیکی"
              loading="lazy"
            />
          </a>
        ) : (
          <span className={badgeClassName} aria-label="نماد اعتماد الکترونیکی">
            <img
              src={
                typeof enamadLogoUrl === 'string' && /^https?:\/\//i.test(enamadLogoUrl.trim())
                  ? '/enamad'
                  : enamadImageUrl
              }
              alt="نماد اعتماد الکترونیکی"
              loading="lazy"
            />
          </span>
        )
      ) : exactEnamadCode || enamadHref ? (
        enamadHref ? (
          <a
            className={badgeClassName}
            href={enamadHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="نماد اعتماد الکترونیکی"
          >
            <Enamad className="text-secondary" />
          </a>
        ) : (
          <span className={badgeClassName} aria-label="نماد اعتماد الکترونیکی">
            <Enamad className="text-secondary" />
          </span>
        )
      ) : null}
      {zarinHref ? (
        <Button asChild variant="ghost" size="icon" className="size-16 rounded-lg bg-muted p-2">
          <a
            href={zarinHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="درگاه پرداخت زرین‌پال"
          >
            <ZarinPalIcon className="size-12" />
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
async function FooterServiceLinks({ showTitle = true }: { showTitle?: boolean } = {}) {
  const pages = await loadPublishedPages();
  const policySlugs = new Set(Object.values(STORE_POLICY_ROUTES).map((route) => route.slice(1)));
  const cmsItems = (pages ?? [])
    .filter((item) => !policySlugs.has(String(item.slug)))
    .map((item) => ({ label: item.title, href: `/page/${item.slug}` }));
  const items = [...POLICY_LINKS, ...cmsItems].slice(0, 6);

  return (
    <>
      {showTitle ? (
        <h3 className="mb-2 text-sm font-semibold text-foreground">صفحه‌های فروشگاه</h3>
      ) : null}
      <div className="flex flex-col items-start">
        {items.map((item) => (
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
      <h3 className="mb-3 text-[15px] font-semibold text-foreground">اپلیکیشن</h3>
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
  const appName = siteInfo?.appName?.trim() || (await resolveStoreName());
  const addresses = siteInfo?.addresses ?? [];
  const phones = siteInfo?.phones ?? [];
  const bio = siteInfo?.bio ?? siteInfo?.description ?? '';
  const fallbackBio = `${appName}؛ فروشگاه تخصصی مواد اولیه، ابزار و ملزومات قنادی با ارسال مطمئن و پشتیبانی پاسخ‌گو.`;
  const socials = siteInfo?.socials ?? [];
  const cd = siteInfo?.customData ?? {};
  const enamadCode = cd.enamad;
  const enamadLogoUrl = cd.enamadLogoUrl;
  const enamadLink = cd.enamadLink;

  return (
    <footer className="relative bg-background text-foreground">
      <div className="flex flex-col gap-2 bg-muted/60 p-3 min-[1200px]:hidden">
        <section className="rounded-xl bg-background px-3">
          <div className="flex items-center justify-between gap-3 py-2">
            <div>
              <p className="text-sm font-semibold">پشتیبانی {appName}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">هفت روز هفته، ۲۴ ساعته</p>
            </div>
            {phones[0] ? (
              <Button
                asChild
                variant="ghost"
                className="h-9 shrink-0 gap-2 rounded-full bg-secondary/10 px-4 text-xs text-secondary hover:bg-secondary/15 hover:text-secondary"
              >
                <a href={`tel:${phones[0].number.replace(/\s+/g, '')}`}>
                  <Phone size={16} aria-hidden="true" />
                  تماس
                </a>
              </Button>
            ) : null}
          </div>
        </section>

        <section className="rounded-xl bg-background px-3">
          <Accordion type="single" collapsible>
            <AccordionItem value="quick-links" className="border-0">
              <AccordionTrigger className="min-h-11 py-2 text-sm font-semibold hover:no-underline">
                دسترسی سریع
              </AccordionTrigger>
              <AccordionContent className="pb-2">
                <FooterQuickLinks showTitle={false} />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Accordion type="single" collapsible>
            <AccordionItem value="service-links" className="border-t border-border">
              <AccordionTrigger className="min-h-11 py-2 text-sm font-semibold hover:no-underline">
                صفحه‌های فروشگاه
              </AccordionTrigger>
              <AccordionContent className="pb-2">
                <FooterServiceLinks showTitle={false} />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </section>

        <section className="rounded-xl bg-background p-3">
          <FooterBrandColumn bio={bio} fallbackBio={fallbackBio} />
          <div className="mt-2">
            <Socials links={socials ?? []} />
          </div>
          <div className="mt-2 border-t border-border pt-2">
            <h3 className="mb-1 text-xs font-semibold text-foreground">نشان‌های اعتماد</h3>
            <TrustBadges
              enamadCode={enamadCode}
              enamadLogoUrl={enamadLogoUrl}
              enamadLink={enamadLink}
              zarinLink={cd.zarinLink}
            />
          </div>
        </section>

        <div className="flex justify-between gap-2 px-1 py-1 text-[10px] text-muted-foreground">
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
        <div className="relative mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-8 px-4 py-6 sm:grid-cols-2 sm:px-6 min-[1200px]:grid-cols-12">
          <div className="min-w-0 min-[1200px]:col-span-2">
            <FooterQuickLinks />
          </div>
          <div className="min-w-0 min-[1200px]:col-span-2">
            <FooterServiceLinks />
          </div>
          <div className="min-w-0 min-[1200px]:col-span-4">
            <FooterContactBlock phones={phones} addresses={addresses} />
          </div>
          <div className="min-w-0 min-[1200px]:col-span-4">
            <FooterBrandColumn bio={bio} fallbackBio={fallbackBio} />
            <div className="mt-2">
              <FooterApps cd={cd} />
            </div>
            <div className="mt-2">
              <Socials links={socials ?? []} />
            </div>
            <div className="mt-2">
              <h3 className="mb-1 text-xs font-semibold text-foreground">نشان‌های اعتماد</h3>
              <TrustBadges
                enamadCode={enamadCode}
                enamadLogoUrl={enamadLogoUrl}
                enamadLink={enamadLink}
                zarinLink={cd.zarinLink}
              />
            </div>
          </div>
        </div>

        <div className="border-t border-border bg-muted/30">
          <div className="mx-auto flex min-h-10 max-w-[1440px] flex-col items-center justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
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
