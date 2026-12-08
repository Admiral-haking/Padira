'use server';

import Logo from '@/components/logo';
import { loadPublishedPages, loadSiteInfo } from '@/lib/cache';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid';
import Link from 'next/link';
import Socials from '../components/socials';
import Enamad, { ZarinPalIcon } from '@/components/e-namad';
import { shellSurfaceSx } from '@/theme/shell-tokens';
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

const expandIcon = (
  <Box component="svg" viewBox="0 0 24 24" sx={{ width: 22, height: 22 }} aria-hidden>
    <path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </Box>
);

const phoneIcon = (
  <Box component="svg" viewBox="0 0 24 24" sx={{ width: 17, height: 17 }} aria-hidden>
    <path
      d="M7.2 3.5 9.4 8l-2 1.6c1.1 2.5 2.9 4.3 5.4 5.4l1.6-2 4.5 2.2-.7 3.3c-.2 1-1.1 1.7-2.1 1.6C9.2 19.5 4.5 14.8 3.9 7.9c-.1-1 .6-1.9 1.6-2.1z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Box>
);

type FooterSocial = { platform: string; url: string };
type FooterPhone = { label?: string | null; number: string };
type FooterAddress = { label?: string | null; address: string };

function FooterBrandColumn({ bio, fallbackBio }: { bio: string; fallbackBio: string }) {
  return (
    <Stack gap={1.25} alignItems={{ xs: 'stretch', md: 'flex-start' }}>
      <Box
        sx={{
          display: 'inline-flex',
          maxWidth: '100%',
          width: 'fit-content',
          p: 0.625,
          borderRadius: 1.5,
          // `background.default` used to be a warm beige here; now it is #FFFFFF,
          // the same as the footer itself, so the tile needs the muted grey to
          // stay visible. `border: '1px solid'` with no colour also resolved to
          // `currentColor` — a near-black box on white.
          bgcolor: 'grey.100',
          border: '1px solid',
          borderColor: 'divider',
          '& a': { color: 'inherit' },
        }}
      >
        <Logo size={48} showName />
      </Box>
      {/*
        One compact paragraph, clamped to two lines. `bio` is operator-entered and has
        no length limit, so an over-long value used to stretch this column far
        past the link columns beside it. The clamp caps the damage without
        truncating the stored value.
      */}
      <Typography
        variant="body2"
        sx={{
          maxWidth: 460,
          color: 'text.secondary',
          fontSize: 12,
          lineHeight: 1.8,
          overflowWrap: 'anywhere',
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {bio || fallbackBio}
      </Typography>
    </Stack>
  );
}

function FooterQuickLinks({ showTitle = true }: { showTitle?: boolean } = {}) {
  return (
    <>
      {/* عنوان ستون با وزن متوسط تا فوتر آرام و کم‌ارتفاع بماند. */}
      {showTitle ? (
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'text.primary', mb: 0.75 }}>
          دسترسی سریع
        </Typography>
      ) : null}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: '1fr' },
          gap: 0.125,
        }}
      >
        {QUICK_LINKS.map((item) => (
          <Button
            key={item.href}
            LinkComponent={Link}
            href={item.href}
            color="inherit"
            sx={{
              justifyContent: 'flex-start',
              px: 0,
              // پیوندهای فوتر متن‌اند، نه دکمه: وزن معمولی، اندازهٔ ۱۵.
              color: 'text.secondary',
              fontWeight: 400,
              fontSize: 13,
              minHeight: 30,
              minWidth: 0,
              textAlign: 'right',
              '&:hover': { color: 'text.primary', bgcolor: 'transparent' },
            }}
          >
            {item.label}
          </Button>
        ))}
      </Box>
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

  return (
    <Stack
      direction="row"
      gap={0.625}
      alignItems="center"
      flexWrap="wrap"
      sx={{
        pt: 0.25,
        maxWidth: '100%',
        '& .MuiButton-root': {
          minWidth: 0,
          flex: '0 0 auto',
          overflow: 'visible',
          color: 'text.primary',
          '& svg, & img': {
            display: 'block',
            width: 'auto',
            maxWidth: 52,
            height: 'auto',
            maxHeight: 58,
          },
        },
        '& .trust-badge': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 64,
          minWidth: 0,
          minHeight: 64,
          maxWidth: '100%',
          p: 0.5,
          borderRadius: 1,
          bgcolor: 'grey.100',
          border: '1px solid',
          borderColor: 'divider',
          overflow: 'hidden',
          '& img, & svg': { display: 'block', width: '100%', height: 'auto', maxHeight: 58 },
        },
      }}
    >
      <Button
        LinkComponent={Link}
        href="https://emalls.ir/Shop/72297/"
        target="_blank"
        sx={{ minWidth: 'auto', p: 0.5, borderRadius: 1, bgcolor: 'grey.100' }}
      >
        <img
          width={58}
          height={86}
          style={{ display: 'block' }}
          alt="نشان اعتباری ایمالز"
          referrerPolicy="origin"
          src="/neshan"
          loading="lazy"
        />
      </Button>
      {enamadHtml ? (
        <Box
          component={enamadHref ? 'a' : 'span'}
          className="trust-badge"
          href={enamadHref ?? undefined}
          target={enamadHref ? '_blank' : undefined}
          rel={enamadHref ? 'noopener noreferrer' : undefined}
          aria-label="نماد اعتماد الکترونیکی"
          dangerouslySetInnerHTML={{ __html: enamadHtml }}
        />
      ) : enamadImageUrl ? (
        <Box
          component={enamadHref ? 'a' : 'span'}
          className="trust-badge"
          href={enamadHref ?? undefined}
          target={enamadHref ? '_blank' : undefined}
          rel={enamadHref ? 'noopener noreferrer' : undefined}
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
        </Box>
      ) : exactEnamadCode || enamadHref ? (
        <Box
          component={enamadHref ? 'a' : 'span'}
          className="trust-badge"
          href={enamadHref ?? undefined}
          target={enamadHref ? '_blank' : undefined}
          rel={enamadHref ? 'noopener noreferrer' : undefined}
          aria-label="نماد اعتماد الکترونیکی"
        >
          <Enamad style={{ color: 'var(--mui-palette-secondary-main)' }} />
        </Box>
      ) : null}
      {zarinHref ? (
        <Button
          LinkComponent={Link}
          href={zarinHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="درگاه پرداخت زرین‌پال"
          sx={{ p: 0.5, borderRadius: 1, bgcolor: 'grey.100' }}
        >
          <ZarinPalIcon />
        </Button>
      ) : null}
    </Stack>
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
        <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'text.primary', mb: 0.75 }}>
          صفحه‌های فروشگاه
        </Typography>
      ) : null}
      <Stack gap={0} alignItems="flex-start">
        {items.map((item) => (
          <Button
            key={item.href}
            LinkComponent={Link}
            href={item.href}
            color="inherit"
            sx={{
              justifyContent: 'flex-start',
              px: 0,
              color: 'text.secondary',
              fontWeight: 400,
              fontSize: 13,
              minHeight: 30,
              minWidth: 0,
              textAlign: 'right',
              '&:hover': { color: 'text.primary', bgcolor: 'transparent' },
            }}
          >
            {item.label}
          </Button>
        ))}
      </Stack>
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
      <Typography sx={{ fontSize: 14, fontWeight: 600, color: 'text.primary', mb: 0.75 }}>
        تماس با ما
      </Typography>
      <Stack gap={0.625}>
        {(phones ?? []).slice(0, 3).map((phone, index) => (
          <Stack key={`${phone.number}-${index}`} gap={0.15}>
            {phone.label ? (
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{phone.label}</Typography>
            ) : null}
            <Typography
              component="a"
              href={`tel:${phone.number.replace(/\s+/g, '')}`}
              dir="ltr"
              sx={{
                unicodeBidi: 'isolate',
                alignSelf: 'flex-start',
                fontSize: 15,
                fontWeight: 600,
                color: 'text.primary',
                textDecoration: 'none',
                letterSpacing: 0.5,
                fontVariantNumeric: 'tabular-nums',
                '&:hover': { color: 'secondary.main' },
              }}
            >
              {phone.number}
            </Typography>
          </Stack>
        ))}
        {(addresses ?? []).slice(0, 2).map((item, index) => (
          <Typography
            key={`${item.address}-${index}`}
            variant="caption"
            sx={{
              color: 'text.secondary',
              fontSize: 11,
              lineHeight: 1.75,
              overflowWrap: 'anywhere',
            }}
          >
            {item.label ? `${item.label}: ${item.address}` : item.address}
          </Typography>
        ))}
      </Stack>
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
      <Typography sx={{ fontSize: 15, fontWeight: 600, color: 'text.primary', mb: 1.5 }}>
        اپلیکیشن
      </Typography>
      <Stack gap={1} alignItems="stretch">
        {links.map((item) => (
          <Button
            key={item.key}
            LinkComponent={Link}
            href={item.href}
            variant="outlined"
            color="inherit"
            sx={{
              justifyContent: 'flex-start',
              borderColor: 'divider',
              color: 'text.primary',
              fontWeight: 500,
              fontSize: 13,
              py: 1,
              '&:hover': { borderColor: 'text.primary', bgcolor: 'action.hover' },
            }}
          >
            {item.label}
          </Button>
        ))}
      </Stack>
    </>
  );
}

const mobileAccordionSx = {
  boxShadow: 'none',
  borderRadius: '0 !important',
  '&:before': { display: 'none' },
} as const;

const mobileAccordionSummarySx = {
  px: 0,
  minHeight: 44,
  '&.Mui-expanded': { minHeight: 44 },
  '& .MuiAccordionSummary-content': { my: 1 },
  '& .MuiAccordionSummary-content.Mui-expanded': { my: 1 },
} as const;

const mobileAccordionDetailsSx = { px: 0, pt: 0, pb: 1 } as const;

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
    <Box
      component="footer"
      sx={{
        ...shellSurfaceSx,
        borderTop: 0,
        position: 'relative',
      }}
    >
      {/* Mobile reference: a grey field containing separate white 12px cards. */}
      <Stack gap={1} sx={{ display: { xs: 'flex', lg: 'none' }, bgcolor: 'grey.100', p: 1.25 }}>
        <Box sx={{ bgcolor: 'background.paper', borderRadius: 1.5, px: 1.5 }}>
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            gap={1}
            sx={{ py: 0.75 }}
          >
            <Box>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>پشتیبانی {appName}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}>
                هفت روز هفته، ۲۴ ساعته
              </Typography>
            </Box>
            {phones[0] ? (
              <Button
                component="a"
                href={`tel:${phones[0].number.replace(/\s+/g, '')}`}
                startIcon={phoneIcon}
                sx={{
                  minWidth: 0,
                  borderRadius: '48px',
                  px: 1.5,
                  py: 0.5,
                  bgcolor: 'rgba(165,42,42,.1)',
                  color: 'secondary.main',
                  fontSize: 12,
                }}
              >
                تماس
              </Button>
            ) : null}
          </Stack>
        </Box>

        <Box sx={{ bgcolor: 'background.paper', borderRadius: 1.5, px: 1.5 }}>
          <Accordion disableGutters sx={mobileAccordionSx}>
            <AccordionSummary expandIcon={expandIcon} sx={mobileAccordionSummarySx}>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>دسترسی سریع</Typography>
            </AccordionSummary>
            <AccordionDetails sx={mobileAccordionDetailsSx}>
              <FooterQuickLinks showTitle={false} />
            </AccordionDetails>
          </Accordion>
          <Accordion
            disableGutters
            sx={{ ...mobileAccordionSx, borderTop: '1px solid', borderColor: 'grey.200' }}
          >
            <AccordionSummary expandIcon={expandIcon} sx={mobileAccordionSummarySx}>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>صفحه‌های فروشگاه</Typography>
            </AccordionSummary>
            <AccordionDetails sx={mobileAccordionDetailsSx}>
              <FooterServiceLinks showTitle={false} />
            </AccordionDetails>
          </Accordion>
        </Box>

        <Box sx={{ bgcolor: 'background.paper', borderRadius: 1.5, p: 1.5 }}>
          <FooterBrandColumn bio={bio} fallbackBio={fallbackBio} />
          <Box sx={{ mt: 1 }}>
            <Socials links={socials ?? []} />
          </Box>
          <Box sx={{ mt: 1, pt: 1, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: 'text.primary', mb: 0.5 }}>
              نشان‌های اعتماد
            </Typography>
            <TrustBadges
              enamadCode={enamadCode}
              enamadLogoUrl={enamadLogoUrl}
              enamadLink={enamadLink}
              zarinLink={cd.zarinLink}
            />
          </Box>
        </Box>

        <Stack direction="row" justifyContent="space-between" gap={1} sx={{ px: 0.5, py: 0.25 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10 }}>
            © {new Date().getFullYear()} {appName}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10 }}>
            طراحی و توسعه{' '}
            <Link href="https://hippogriff.ir/fa" style={{ color: 'inherit' }}>
              هیپوگریف
            </Link>
          </Typography>
        </Stack>
      </Stack>

      <Box sx={{ display: { xs: 'none', lg: 'block' } }}>
        <Container
          maxWidth="xl"
          sx={{
            position: 'relative',
            py: 2.5,
            maxWidth: '1440px',
            px: 3,
            overflow: 'visible',
          }}
        >
          <Grid container spacing={2.5} alignItems="flex-start">
            <Grid size={{ lg: 2 }} sx={{ minWidth: 0 }}>
              <FooterQuickLinks />
            </Grid>
            <Grid size={{ lg: 2 }} sx={{ minWidth: 0 }}>
              <FooterServiceLinks />
            </Grid>
            <Grid size={{ lg: 4 }} sx={{ minWidth: 0 }}>
              <FooterContactBlock phones={phones} addresses={addresses} />
            </Grid>
            <Grid size={{ lg: 4 }} sx={{ minWidth: 0 }}>
              <FooterBrandColumn bio={bio} fallbackBio={fallbackBio} />
              <Box sx={{ mt: 1 }}>
                <FooterApps cd={cd} />
              </Box>
              <Box sx={{ mt: 1 }}>
                <Socials links={socials ?? []} />
              </Box>
              <Box sx={{ mt: 1 }}>
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: 'text.primary', mb: 0.5 }}>
                  نشان‌های اعتماد
                </Typography>
                <TrustBadges
                  enamadCode={enamadCode}
                  enamadLogoUrl={enamadLogoUrl}
                  enamadLink={enamadLink}
                  zarinLink={cd.zarinLink}
                />
              </Box>
            </Grid>
          </Grid>
        </Container>

        {/* نوار کپی‌رایت: یک باند تمام‌عرض با خاکستری بسیار روشن، جدا از بدنهٔ
          سفید فوتر. قبلاً فقط یک خط جداکننده داخل همان کانتینر بود و انتهای
          صفحه بی‌پایان به نظر می‌رسید. */}
        <Box sx={{ bgcolor: 'grey.50', borderTop: '1px solid', borderColor: 'divider' }}>
          <Container maxWidth="xl" sx={{ px: { xs: 1.5, sm: 2, lg: 3 } }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems="center"
              justifyContent="space-between"
              gap={1}
              sx={{ minHeight: 38 }}
            >
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                © {new Date().getFullYear()} {appName}
              </Typography>
              {/* سطح ۳ — شبکه‌های اجتماعی کنار کپی‌رایت. قبلاً ته ستون معرفی برند
                بود و در انتهای یک پاراگراف گم می‌شد. */}
              <Typography variant="caption" component="div" sx={{ color: 'text.secondary' }}>
                طراحی و توسعه در{' '}
                <Link href="https://hippogriff.ir/fa" style={{ color: 'inherit' }}>
                  هیپوگریف
                </Link>
              </Typography>
            </Stack>
          </Container>
        </Box>
      </Box>
    </Box>
  );
}
