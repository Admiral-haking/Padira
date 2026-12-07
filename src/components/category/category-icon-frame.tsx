'use client';

import { Box, type SxProps, type Theme } from '@mui/material';
import OptimizedImage from '@/components/image';

type CategoryIconFrameProps = {
  name?: string | null;
  src?: string | null;
  size?: number | { xs?: number; sm?: number; md?: number; lg?: number };
  imageSizes?: string;
  sx?: SxProps<Theme>;
};

export default function CategoryIconFrame({
  name,
  src,
  size = { xs: 58, lg: 138 },
  imageSizes = '(max-width: 1023px) 58px, 138px',
  sx,
}: CategoryIconFrameProps) {
  const fallbackLabel = name?.trim().charAt(0) || '•';

  return (
    <Box
      sx={{
        position: 'relative',
        width: size,
        height: size,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        overflow: 'hidden',
        borderRadius: { xs: 3, lg: 4 },
        background:
          'linear-gradient(145deg, rgba(var(--mui-palette-primary-mainChannel) / 0.09), rgba(var(--mui-palette-background-paperChannel) / 0.96) 58%)',
        border: '1px solid rgba(var(--mui-palette-primary-mainChannel) / 0.12)',
        color: 'text.secondary',
        fontSize: { xs: 16, lg: 24 },
        fontWeight: 800,
        boxShadow: '0 3px 12px rgba(var(--mui-palette-text-primaryChannel) / 0.05)',
        isolation: 'isolate',
        '&::after': {
          content: '""',
          position: 'absolute',
          inset: '8%',
          zIndex: 0,
          borderRadius: { xs: 2.25, lg: 3 },
          bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / 0.72)',
        },
        transition:
          'transform 160ms ease, border-color 160ms ease, box-shadow 160ms ease, background-color 160ms ease',
        '@media (hover: hover)': {
          'a:hover &, button:hover &': {
            transform: 'translateY(-4px)',
            borderColor: 'secondary.main',
            boxShadow: '0 8px 22px rgba(var(--mui-palette-text-primaryChannel) / 0.09)',
          },
        },
        'a:active &, button:active &': { transform: 'scale(0.97)' },
        '@media (prefers-reduced-motion: reduce)': {
          transition: 'none',
          'a:hover &, button:hover &, a:active &, button:active &': { transform: 'none' },
        },
        ...sx,
      }}
    >
      {src ? (
        <OptimizedImage
          src={src}
          alt={name ?? ''}
          fill
          loading="lazy"
          sizes={imageSizes}
          containerStyle={{
            backgroundColor: 'transparent',
            borderRadius: 0,
            zIndex: 1,
          }}
          style={{
            objectFit: 'contain',
            padding: '3%',
            mixBlendMode: 'multiply',
            transform: 'scale(1.08)',
          }}
        />
      ) : (
        <Box
          component="span"
          sx={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            placeItems: 'center',
            width: '58%',
            aspectRatio: '1 / 1',
            borderRadius: '50%',
            color: 'primary.contrastText',
            bgcolor: 'primary.main',
            fontSize: { xs: 24, lg: 38 },
            fontWeight: 900,
          }}
        >
          {fallbackLabel}
        </Box>
      )}
    </Box>
  );
}
