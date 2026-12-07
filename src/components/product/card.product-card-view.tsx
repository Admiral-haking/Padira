'use client';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import { Box, Card, CardContent, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import OptimizedImage from '../image';
import CurrencyMark from './currency-mark';
import DigikalaOffer from './digikala-offer';
import { FALLBACK_IMAGE, ACCENT, faNumber, formatPrice, resolveColorSwatch } from './card.shared';
import { surfaceCardSx } from '@/theme/surface-tokens';
import type { useProductCardController } from './card.product-card-controller';
import { AvailabilityBadge } from '@/components/storefront/storefront-primitives';

type Model = ReturnType<typeof useProductCardController>;

export function renderProductCard(model: Model) {
  const {
    title,
    brand,
    finalPrice,
    originalPrice,
    discountPercent,
    inStock,
    stockCount,
    imageUrl,
    priorityImage,
    digikalaOffer,
    showDigikalaOffer,
    hasDiscount,
    lowStock,
    href,
    rating,
    reviewCount,
    displayColors,
    sizeCount,
    isCompared,
    toggleCompare,
  } = model;

  return (
    <Card
      component="div"
      suppressHydrationWarning
      sx={{
        ...surfaceCardSx,
        position: 'relative',
        boxShadow: 'none',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minWidth: 0,
        maxWidth: '100%',
        filter: inStock ? 'none' : 'grayscale(60%)',
        transition: 'border-color .18s ease, box-shadow .18s ease, transform .18s ease',
        '@media (hover: hover)': {
          '&:hover': {
            borderColor: 'secondary.main',
            boxShadow: 'none',
          },
        },
      }}
    >
      <Link
        href={href}
        aria-label={inStock ? 'مشاهده و خرید' : 'ناموجود'}
        style={{ display: 'block', minWidth: 0, maxWidth: '100%', overflow: 'hidden' }}
        onFocus={(event) => {
          event.currentTarget.style.outline = '3px solid var(--mui-palette-secondary-main)';
          event.currentTarget.style.outlineOffset = '-3px';
        }}
        onBlur={(event) => {
          event.currentTarget.style.outline = '';
          event.currentTarget.style.outlineOffset = '';
        }}
      >
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            aspectRatio: '1 / 1',
            overflow: 'hidden',
            // A restrained dark well makes light-background apparel photography
            // readable while preserving the storefront's black-red palette.
            bgcolor: 'grey.100',
            borderRadius: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            // Breathing room so a full-bleed photo never touches the border.
            p: { xs: 0.75, md: 1 },
          }}
        >
          <OptimizedImage
            alt={title}
            src={imageUrl ?? FALLBACK_IMAGE}
            fallbackSrc={FALLBACK_IMAGE}
            fill
            priority={priorityImage}
            fetchPriority={priorityImage ? 'high' : 'auto'}
            loading={priorityImage ? undefined : 'lazy'}
            sizes="(max-width: 600px) 46vw, (max-width: 900px) 33vw, 25vw"
            // `contain`, not `cover`. Cover filled the 5:6 well by cropping, so a
            // wide or square product photo lost its edges — shoes with the toe
            // cut off, a bag with no handle. Contain shows the whole product and
            // lets the grey well absorb the leftover space.
            style={{ objectFit: 'contain', transition: 'transform 300ms ease' }}
            containerStyle={{ backgroundColor: 'transparent' }}
          />

          {hasDiscount && typeof discountPercent === 'number' && discountPercent > 0 && (
            <Box
              sx={{
                position: 'absolute',
                top: 8,
                left: 8,
                minWidth: { xs: 38, md: 44 },
                height: 24,
                px: 0.75,
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'error.main',
                color: 'common.white',
                borderRadius: 1,
                fontSize: { xs: 12, md: 12 },
                fontWeight: 800,
                lineHeight: 1,
              }}
            >
              {faNumber(discountPercent)}٪
            </Box>
          )}

          {!inStock && (
            <Stack
              alignItems="center"
              justifyContent="center"
              sx={{
                position: 'absolute',
                inset: 0,
                bgcolor: 'rgba(var(--mui-palette-common-onBackgroundChannel) / 0.4)',
                backdropFilter: 'blur(1.5px)',
              }}
            >
              <Typography
                sx={{
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 999,
                  fontWeight: 800,
                  fontSize: 13,
                  color: 'text.primary',
                  bgcolor: 'background.paper',
                  border: '1px solid',
                  borderColor: 'divider',
                }}
              >
                ناموجود
              </Typography>
            </Stack>
          )}

          {lowStock && (
            <Box
              sx={{
                position: 'absolute',
                bottom: 8,
                left: '50%',
                width: 'auto',
                transform: 'translateX(-50%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 0.5,
                bgcolor: 'error.main',
                color: 'common.white',
                borderRadius: '6px',
                px: 0.75,
                py: 0.35,
                fontSize: { xs: 10, md: 11 },
                fontWeight: 700,
                lineHeight: 1.4,
                whiteSpace: 'nowrap',
              }}
            >
              <Box component="svg" viewBox="0 0 24 24" sx={{ width: '1em', height: '1em' }}>
                <path
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.8"
                  d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0"
                />
              </Box>
              باقی مانده {faNumber(stockCount as number)} عدد
            </Box>
          )}
        </Box>
      </Link>

      <CardContent
        sx={{
          p: { xs: '7px 8px 8px', md: '10px 11px 11px' },
          pb: { xs: '8px !important', md: '11px !important' },
          display: 'flex',
          flexDirection: 'column',
          gap: { xs: 0.625, md: 0.75 },
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
        }}
      >
        {/* Brand eyebrow. One muted line above the title is what gives the text
            block a hierarchy instead of a single grey paragraph — reserved even
            when absent so titles start at the same y across a row. */}
        <Typography
          component="span"
          sx={{
            height: 14,
            fontSize: 11,
            fontWeight: 600,
            lineHeight: '14px',
            color: 'text.secondary',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {brand ?? ''}
        </Typography>

        <Typography
          component={Link}
          href={href}
          title={title}
          sx={{
            color: 'text.primary',
            fontSize: { xs: 13, md: 13.5 },
            fontWeight: 400,
            lineHeight: 1.55,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: '3.1em',
            width: '100%',
            maxWidth: '100%',
            textDecoration: 'none',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
            '&:hover': { color: ACCENT },
          }}
        >
          {title}
        </Typography>

        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={0.75}
          sx={{ minWidth: 0, height: 20, overflow: 'hidden', color: 'text.secondary' }}
        >
          <Stack direction="row" alignItems="center" gap={0.35} sx={{ minWidth: 34 }}>
            {rating > 0 ? (
              <>
                <StarRoundedIcon sx={{ fontSize: 15, color: 'warning.main' }} />
                <Typography sx={{ fontSize: 11.5, lineHeight: 1 }}>
                  {rating.toLocaleString('fa-IR', { maximumFractionDigits: 1 })}
                  {reviewCount ? ` (${faNumber(reviewCount)})` : ''}
                </Typography>
              </>
            ) : null}
          </Stack>
          <Stack direction="row" alignItems="center" gap={0.35} sx={{ minWidth: 0 }}>
            {displayColors.map((color, index) => (
              <Box
                key={`${color}-${index}`}
                aria-label={`رنگ ${index + 1}`}
                sx={{
                  width: 11,
                  height: 11,
                  flexShrink: 0,
                  borderRadius: '50%',
                  bgcolor: resolveColorSwatch(color),
                  border: '1px solid',
                  borderColor: 'grey.500',
                }}
              />
            ))}
            {sizeCount > 0 ? (
              <Typography sx={{ ms: 0.25, fontSize: 11.5, whiteSpace: 'nowrap' }}>
                {faNumber(sizeCount)} سایز
              </Typography>
            ) : null}
          </Stack>
        </Stack>

        <Box sx={{ mt: 'auto', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          {showDigikalaOffer && digikalaOffer && (
            <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
              <DigikalaOffer offer={digikalaOffer} fallbackImageUrl={imageUrl} size="compact" />
            </Box>
          )}

          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'stretch', sm: 'flex-end' }}
            justifyContent={{ xs: 'flex-start', sm: 'space-between' }}
            gap={{ xs: 0.4, sm: 1 }}
            sx={{ minWidth: 0, width: '100%' }}
          >
            <Box
              sx={{
                width: { xs: '100%', sm: 'auto' },
                minWidth: 0,
                display: 'flex',
                justifyContent: { xs: 'flex-start', sm: 'initial' },
              }}
            >
              <AvailabilityBadge inStock={inStock} lowStock={lowStock} stockCount={stockCount} />
            </Box>
            <Stack
              spacing={0}
              alignItems="flex-end"
              sx={{
                minWidth: 0,
                width: { xs: '100%', sm: 'auto' },
                maxWidth: '100%',
                flex: { sm: '1 1 auto' },
                flexShrink: 1,
              }}
            >
              {/* Old price and the saving sit on one line. The row is reserved
                  even without a discount so the final price never shifts up and
                  leaves a ragged baseline across a row of cards. */}
              <Stack
                direction="row"
                alignItems="center"
                gap={0.75}
                justifyContent="flex-end"
                flexWrap={{ xs: 'wrap', sm: 'nowrap' }}
                sx={{ minHeight: 16, minWidth: 0, maxWidth: '100%', rowGap: 0.25 }}
              >
                {hasDiscount && (
                  <>
                    <Typography
                      variant="priceStrike"
                      sx={{
                        color: 'text.secondary',
                        fontSize: { xs: 11.5, md: 12 },
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {formatPrice(originalPrice as number)}
                    </Typography>
                    {typeof discountPercent === 'number' && discountPercent > 0 ? (
                      <Typography
                        component="span"
                        sx={{
                          flexShrink: 0,
                          px: 0.5,
                          py: 0.15,
                          borderRadius: '6px',
                          // Solid accent, not a 10% tint. A discount is the one
                          // thing a deals row exists to shout about, and a pale
                          // wash of the accent read as decoration rather than as
                          // a price signal.
                          bgcolor: 'secondary.main',
                          color: 'secondary.contrastText',
                          fontSize: { xs: 9, md: 10 },
                          fontWeight: 800,
                          lineHeight: 1.6,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {faNumber(discountPercent)}٪ تخفیف
                      </Typography>
                    ) : null}
                  </>
                )}
              </Stack>
              <Stack
                direction="row"
                alignItems="baseline"
                justifyContent="flex-end"
                gap={0.5}
                sx={{ minWidth: 0, maxWidth: '100%' }}
              >
                <Typography
                  variant="price"
                  color="text.primary"
                  sx={{
                    // No `fontWeight` here on purpose: the `price` variant is
                    // already 900, and a local 700 override was quietly making
                    // the one number a shopper scans for lighter than the design
                    // system intends. Size is nudged up on phones for the same
                    // reason — at 12px it lost to the product title beside it.
                    fontSize: { xs: 14, sm: 15, md: 18 },
                    lineHeight: 1.3,
                    whiteSpace: 'nowrap',
                    minWidth: 0,
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatPrice(finalPrice)}
                </Typography>
                <CurrencyMark size={19} />
              </Stack>
            </Stack>
          </Stack>

          {/* Footer dock.
              Actions live down here, never as overlays on the image: an icon
              floating over the photo hides the product and is a coin-flip tap
              target on a phone. The row is always rendered — even with no
              urgency line — so every card in a grid ends at the same baseline. */}
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.75, minWidth: 0 }}>
            <Box
              component={inStock ? Link : 'div'}
              href={inStock ? href : undefined}
              aria-label={inStock ? 'مشاهده و انتخاب محصول' : 'ناموجود'}
              sx={{
                flex: 1,
                minWidth: 0,
                display: 'grid',
                placeItems: 'center',
                minHeight: { xs: 44, md: 40 },
                px: 1,
                borderRadius: 1,
                textDecoration: 'none',
                fontSize: { xs: 13, md: 13 },
                fontWeight: 700,
                whiteSpace: 'nowrap',
                bgcolor: inStock ? 'secondary.main' : 'grey.100',
                color: inStock ? 'secondary.contrastText' : 'text.disabled',
                pointerEvents: inStock ? 'auto' : 'none',
                transition: 'background-color .2s ease',
                '&:hover': inStock ? { bgcolor: 'secondary.dark' } : undefined,
                '&:focus-visible': {
                  outline: '3px solid var(--mui-palette-secondary-main)',
                  outlineOffset: 2,
                },
              }}
            >
              {inStock ? (
                <>
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                    مشاهده و خرید
                  </Box>
                  <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                    خرید
                  </Box>
                </>
              ) : (
                'ناموجود'
              )}
            </Box>

            <Box
              component="button"
              type="button"
              onClick={toggleCompare}
              aria-pressed={isCompared}
              aria-label={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
              title={isCompared ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
              sx={{
                flexShrink: 0,
                width: { xs: 44, md: 40 },
                height: { xs: 44, md: 40 },
                display: 'grid',
                placeItems: 'center',
                p: 0,
                borderRadius: 1,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: isCompared ? 'secondary.main' : 'divider',
                bgcolor: isCompared
                  ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.08)'
                  : 'background.paper',
                color: isCompared ? 'secondary.main' : 'text.secondary',
                transition: 'border-color .2s ease, color .2s ease, background-color .2s ease',
                '&:hover': { borderColor: 'text.primary', color: 'text.primary' },
                '&:focus-visible': {
                  outline: '3px solid var(--mui-palette-secondary-main)',
                  outlineOffset: 2,
                },
              }}
            >
              <Box component="svg" viewBox="0 0 24 24" sx={{ width: 17, height: 17 }}>
                <path
                  fill="currentColor"
                  d="M4 5.75A.75.75 0 0 1 4.75 5h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 4 5.75m0 6A.75.75 0 0 1 4.75 11h14.5a.75.75 0 0 1 0 1.5H4.75a.75.75 0 0 1-.75-.75m0 6A.75.75 0 0 1 4.75 17h8.5a.75.75 0 0 1 0 1.5h-8.5A.75.75 0 0 1 4 17.75"
                />
              </Box>
            </Box>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
