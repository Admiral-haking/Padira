import { Box, Stack, Typography } from '@mui/material';
import Image from 'next/image';
import type { ReactNode } from 'react';

import ContextHelpButton from '@/components/help/context-help-button';
import { surfaceCardPadding, surfaceCardSx } from '@/theme/surface-tokens';

type SectionCardProps = {
  id?: string;
  title: string;
  /** Optional illustrated heading while retaining the real text for accessibility. */
  titleImageSrc?: string;
  subtitle?: string;
  /** Rendered at the inline-end of the title row (e.g. a "see all" link). */
  action?: ReactNode;
  /** Colour of the accent bar beside the heading. */
  accent?: 'secondary' | 'success';
  /** Drops the inner padding for children that manage their own edges (carousels). */
  flush?: boolean;
  /** Bani-style homepage surface treatment. */
  variant?: 'plain' | 'highlight' | 'flash';
  children: ReactNode;
};

/**
 * A titled white card — the unit every public page is built from.
 *
 * The product page and the store pages each grew their own copy of this shape
 * during the redesign (`PdpSection`, `StoreSection`, `ProductSuggestionGrid`).
 * The homepage was about to be the fourth, so it lives here now: one heading
 * rhythm, one radius, one padding, sourced from `theme/surface-tokens`.
 *
 * `flush` exists for horizontal carousels, which need to bleed to the card edge
 * so a partially visible card signals "scrollable" — but still want the padded
 * heading above them.
 */
export default function SectionCard({
  id,
  title,
  titleImageSrc,
  subtitle,
  action,
  accent = 'secondary',
  flush = false,
  variant = 'plain',
  children,
}: SectionCardProps) {
  const headingId = id ? `${id}-title` : undefined;
  const isFlash = variant === 'flash';
  const isHighlight = variant === 'highlight';

  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={headingId}
      sx={{
        ...surfaceCardSx,
        p: flush ? 0 : surfaceCardPadding,
        overflow: 'hidden',
        borderRadius: variant === 'plain' ? 1.5 : '16px 16px 0 0',
        background: isFlash
          ? 'linear-gradient(180deg, #000 0%, #000 50%, #fff 100%)'
          : isHighlight
            ? 'linear-gradient(180deg, #f0f0f2 0%, #f0f0f2 50%, #fff 100%)'
            : '#fff',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{
          mb: flush ? 1.5 : { xs: 1.25, md: 1.5 },
          px: flush ? { xs: 1.5, md: 2 } : 0,
          pt: flush ? { xs: 1.5, md: 2 } : 0,
          pb: 0,
        }}
      >
        <Stack direction="row" alignItems="center" gap={1} sx={{ minWidth: 0 }}>
          <Box sx={{ minWidth: 0 }}>
            {titleImageSrc ? (
              <Box component="h2" id={headingId} sx={{ m: 0, lineHeight: 0 }}>
                {/*
                  The responsive size lives on this wrapper and the image fills
                  it. It must not go on the image itself: `width` and `height`
                  are MUI *system props*, so `Box component={Image}` swallowed
                  them as styles and never forwarded them to `next/image`, which
                  then threw "missing required width property" during SSR. That
                  throw aborted the stream, so the hero's Suspense boundary never
                  received its reveal script and the homepage rendered empty.
                */}
                <Box
                  sx={{
                    position: 'relative',
                    width: { xs: 'min(43vw, 190px)', sm: 230, lg: 270 },
                    height: { xs: 48, sm: 56, lg: 64 },
                  }}
                >
                  <Image
                    src={titleImageSrc}
                    alt={title}
                    fill
                    unoptimized
                    sizes="(max-width: 600px) 43vw, 270px"
                    style={{ objectFit: 'contain', objectPosition: 'right center' }}
                  />
                </Box>
              </Box>
            ) : (
              <Typography
                id={headingId}
                component="h2"
                sx={{
                  fontSize: { xs: 15, lg: 19 },
                  fontWeight: 600,
                  letterSpacing: 0,
                  color: isFlash ? 'common.white' : 'text.primary',
                }}
              >
                {title}
              </Typography>
            )}
            {subtitle ? (
              <Typography
                sx={{ fontSize: 12.5, color: isFlash ? 'grey.300' : 'text.secondary', mt: 0.4 }}
              >
                {subtitle}
              </Typography>
            ) : null}
          </Box>
        </Stack>
        <Stack direction="row" alignItems="center" gap={0.5}>
          <ContextHelpButton label={title} />
          {action}
        </Stack>
      </Stack>
      {children}
    </Box>
  );
}
