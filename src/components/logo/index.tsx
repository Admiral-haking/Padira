'use server';
import { loadSiteInfo } from '@/lib/cache';
import { resolveStoreName } from '@/services/settings/storeName';
import { Box } from '@mui/material';
import Link from 'next/link';
import OptimizedImage from '../image';

function BrandWordmark({ name, logoSize }: { name: string; logoSize: number }) {
  return (
    <Box
      component="span"
      sx={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        px: 0.25,
        pb: 0.65,
        color: '#101010',
        fontFamily:
          '"IranNastaliq", "Noto Nastaliq Urdu", "Noto Nastaliq Arabic", var(--font-default), Tahoma, sans-serif',
        fontSize: Math.max(logoSize * 0.56, 18),
        fontWeight: 900,
        lineHeight: 1,
        letterSpacing: 0,
        whiteSpace: 'nowrap',
        textShadow: '0 1px 0 rgba(255,255,255,.9), 0 7px 18px rgba(16,16,16,.16)',
        '&::before': {
          content: '""',
          position: 'absolute',
          insetInline: '8%',
          bottom: 0,
          height: Math.max(logoSize * 0.08, 3),
          borderRadius: 999,
          background:
            'linear-gradient(90deg, rgba(16,16,16,0), rgba(16,16,16,.9) 24%, rgba(16,16,16,.9) 72%, rgba(16,16,16,0))',
          opacity: 0.8,
          transform: 'skewX(-18deg)',
        },
        '&::after': {
          content: '""',
          position: 'absolute',
          insetInlineStart: '-10%',
          bottom: Math.max(logoSize * 0.05, 2),
          width: Math.max(logoSize * 0.38, 14),
          height: Math.max(logoSize * 0.18, 7),
          borderBottom: '2px solid rgba(16,16,16,.75)',
          borderRadius: '0 0 999px 999px',
          transform: 'rotate(-10deg)',
        },
      }}
    >
      {name}
    </Box>
  );
}

export default async function Logo({
  size = 40,
  showName = false,
}: {
  size?: number;
  showName?: boolean;
}) {
  const siteInfo = await loadSiteInfo();
  const appName = await resolveStoreName();
  const logoField = siteInfo?.logo;
  const logoId = logoField
    ? String(logoField.thumbId ?? logoField.mobileId ?? logoField.originalId ?? '')
    : '';
  const logoSrc = logoId ? `/api/media/${logoId}` : '/padira-icon.svg';

  return (
    <Box
      component={Link}
      href="/"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: showName ? { xs: 1, md: 1.5 } : 0,
        color: 'inherit',
        textDecoration: 'none',
      }}
    >
      <Box
        sx={{
          bgcolor: 'white',
          p: 0.5,
          borderRadius: 1,
          width: size,
          height: size,
          position: 'relative',
        }}
      >
        <OptimizedImage
          src={logoSrc}
          alt={appName}
          fill
          style={{
            objectFit: 'contain',
          }}
          priority={false}
        />
      </Box>
      {showName ? <BrandWordmark name={appName} logoSize={size} /> : null}
    </Box>
  );
}
