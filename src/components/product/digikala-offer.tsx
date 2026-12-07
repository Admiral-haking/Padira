'use client';
import { Box, Stack, Typography } from '@mui/material';
import { FALLBACK_IMAGE, faNumber, formatPrice, type ProductDigikalaOffer } from './card.shared';
import CurrencyMark from './currency-mark';

type DigikalaOfferSize = 'compact' | 'expanded';

const SIZE_TOKENS: Record<
  DigikalaOfferSize,
  {
    thumb: number;
    gap: number;
    padding: number;
    radius: number;
    logo: number;
    headingFontSize: number;
    originalFontSize: number;
    priceFontSize: number;
    currencyFontSize: number;
    ctaFontSize: number;
    ctaPaddingX: number;
    ctaPaddingY: number;
  }
> = {
  compact: {
    thumb: 58,
    gap: 1,
    padding: 0.85,
    radius: 2,
    logo: 22,
    headingFontSize: 11.5,
    originalFontSize: 10,
    priceFontSize: 14.5,
    currencyFontSize: 9.5,
    ctaFontSize: 10.5,
    ctaPaddingX: 0.8,
    ctaPaddingY: 0.35,
  },
  expanded: {
    thumb: 76,
    gap: 1.5,
    padding: 1.25,
    radius: 2.5,
    logo: 26,
    headingFontSize: 13.5,
    originalFontSize: 11.5,
    priceFontSize: 18,
    currencyFontSize: 11,
    ctaFontSize: 12.5,
    ctaPaddingX: 1.4,
    ctaPaddingY: 0.6,
  },
};

function DigikalaOfferThumb({
  offer,
  offerImageUrl,
  fallbackImageUrl,
  hasDiscount,
  size,
}: {
  offer: ProductDigikalaOffer;
  offerImageUrl: string;
  fallbackImageUrl: string;
  hasDiscount: boolean;
  size: number;
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        width: size,
        height: size,
        borderRadius: 1.5,
        overflow: 'hidden',
        // چاه تصویر: همان خاکستری خنثای بقیهٔ سایت، نه یک مربع تیره.
        bgcolor: 'grey.100',
        border: '1px solid',
        borderColor: 'divider',
        flexShrink: 0,
      }}
    >
      <Box
        component="img"
        src={offerImageUrl}
        alt={offer.title || 'تصویر کالا در دیجی‌کالا'}
        loading="lazy"
        onError={(event) => {
          const image = event.currentTarget;
          if (image.dataset.fallbackApplied === 'site') {
            image.dataset.fallbackApplied = 'sample';
            image.src = FALLBACK_IMAGE;
            return;
          }
          if (image.dataset.fallbackApplied === 'sample') {
            return;
          }
          image.dataset.fallbackApplied = fallbackImageUrl === FALLBACK_IMAGE ? 'sample' : 'site';
          image.src = fallbackImageUrl;
        }}
        sx={{ width: '100%', height: '100%', objectFit: 'contain', p: 0.35 }}
      />
      {hasDiscount && typeof offer.discountPercent === 'number' && offer.discountPercent > 0 && (
        <Box
          sx={{
            position: 'absolute',
            top: 4,
            right: 4,
            px: 0.45,
            py: 0.15,
            borderRadius: 1,
            fontSize: 12,
            fontWeight: 900,
            bgcolor: 'secondary.main',
            color: 'secondary.contrastText',
          }}
        >
          {faNumber(offer.discountPercent)}٪
        </Box>
      )}
    </Box>
  );
}

export default function DigikalaOffer({
  offer,
  fallbackImageUrl,
  size = 'compact',
}: {
  offer: ProductDigikalaOffer;
  fallbackImageUrl?: string;
  size?: DigikalaOfferSize;
}) {
  const tokens = SIZE_TOKENS[size];
  const hasDiscount = Boolean(offer.originalPrice && offer.originalPrice > offer.finalPrice);
  const offerImageUrl = offer.imageUrl || fallbackImageUrl || FALLBACK_IMAGE;
  const safeFallbackImageUrl =
    fallbackImageUrl && fallbackImageUrl !== offerImageUrl ? fallbackImageUrl : FALLBACK_IMAGE;

  return (
    <Box
      component="a"
      href={offer.productUrl}
      target="_blank"
      rel="noopener noreferrer nofollow sponsored"
      aria-label="خرید این کالا از دیجی‌کالا"
      sx={{
        position: 'relative',
        overflow: 'hidden',
        display: 'grid',
        gridTemplateColumns: `${tokens.thumb}px 1fr`,
        alignItems: 'center',
        gap: tokens.gap,
        p: tokens.padding,
        borderRadius: tokens.radius,
        textDecoration: 'none',
        // کارت سفید با خط مو، مثل هر کارت دیگر سایت. نسخهٔ قبلی یک کادر تیره با
        // درخشش قرمز و انیمیشن براق‌شونده بود که روی صفحهٔ سفید مثل بنر تبلیغاتی
        // بیرون می‌زد و تنها جای باقی‌ماندهٔ رنگ قرمز در سایت بود.
        color: 'text.primary',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        transition: 'border-color .2s ease',
        '@media (hover: hover)': {
          '&:hover': { borderColor: 'text.primary' },
        },
      }}
    >
      <DigikalaOfferThumb
        offer={offer}
        offerImageUrl={offerImageUrl}
        fallbackImageUrl={safeFallbackImageUrl}
        hasDiscount={hasDiscount}
        size={tokens.thumb}
      />

      <Stack spacing={0.45} minWidth={0}>
        <Stack direction="row" alignItems="center" gap={0.55} minWidth={0}>
          <Box
            component="img"
            src="/payment-logos/dg.png"
            alt="دیجی‌کالا"
            // Intrinsic width/height so the browser reserves the box before the
            // image loads (no layout shift; clears Lighthouse's "unsized image").
            width={tokens.logo}
            height={tokens.logo}
            sx={{
              width: tokens.logo,
              height: tokens.logo,
              borderRadius: '50%',
              bgcolor: '#fff',
              p: '2px',
              border: '1px solid',
              borderColor: 'divider',
            }}
          />
          <Typography
            sx={{
              fontSize: tokens.headingFontSize,
              fontWeight: 900,
              color: 'text.primary',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            خرید از دیجی‌کالا
          </Typography>
        </Stack>

        <Stack direction="row" alignItems="flex-end" justifyContent="space-between" gap={1}>
          <Stack spacing={0} minWidth={0}>
            {hasDiscount && (
              <Typography
                sx={{
                  fontSize: tokens.originalFontSize,
                  lineHeight: 1.3,
                  color: 'text.secondary',
                  textDecoration: 'line-through',
                }}
              >
                {formatPrice(offer.originalPrice as number)}
              </Typography>
            )}
            <Stack direction="row" alignItems="baseline" gap={0.35}>
              <Typography
                sx={{
                  fontSize: tokens.priceFontSize,
                  fontWeight: 950,
                  color: 'text.primary',
                  lineHeight: 1.2,
                }}
              >
                {formatPrice(offer.finalPrice)}
              </Typography>
              <CurrencyMark size={Math.max(16, Math.round(tokens.currencyFontSize * 1.8))} />
            </Stack>
          </Stack>

          <Typography
            sx={{
              flexShrink: 0,
              px: tokens.ctaPaddingX,
              py: tokens.ctaPaddingY,
              borderRadius: 1.5,
              fontSize: tokens.ctaFontSize,
              fontWeight: 900,
              color: 'secondary.contrastText',
              bgcolor: 'secondary.main',
            }}
          >
            مشاهده
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}
