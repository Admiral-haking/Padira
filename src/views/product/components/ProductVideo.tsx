'use client';

import { useMemo, useState } from 'react';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import PlayCircleFilledRoundedIcon from '@mui/icons-material/PlayCircleFilledRounded';
import OndemandVideoRoundedIcon from '@mui/icons-material/OndemandVideoRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Stack,
  Typography,
} from '@mui/material';

type ProductVideoProps = {
  url?: string;
  title: string;
};

type Resolved = { kind: 'iframe'; src: string } | { kind: 'file'; src: string } | { kind: 'none' };

function resolveVideo(rawUrl?: string): Resolved {
  const url = rawUrl?.trim();
  if (!url) return { kind: 'none' };

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { kind: 'file', src: url };
  }

  const youtube = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/,
  );
  if (youtube) {
    return { kind: 'iframe', src: `https://www.youtube.com/embed/${youtube[1]}` };
  }

  const aparat = url.match(/aparat\.com\/v\/([A-Za-z0-9]+)/);
  if (aparat) {
    return {
      kind: 'iframe',
      src: `https://www.aparat.com/video/video/embed/videohash/${aparat[1]}/vt/frame`,
    };
  }

  return { kind: 'none' };
}

/**
 * Lazy product video (backlog item 12). Renders a lightweight play card first
 * and only mounts the (heavy) iframe/video element after the user clicks, so it
 * never costs bandwidth or LCP on load. Supports YouTube, Aparat, and direct files.
 */
export default function ProductVideo({ url, title }: ProductVideoProps) {
  const resolved = useMemo(() => resolveVideo(url), [url]);
  const [active, setActive] = useState(false);

  if (resolved.kind === 'none') {
    return null;
  }

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        mt: { xs: 1, md: 1.5 },
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        boxShadow: 'none',
        '&::before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRoundedIcon />}
        sx={{ px: { xs: 1.5, md: 2 }, minHeight: 48 }}
      >
        <Stack direction="row" alignItems="center" gap={1}>
          <OndemandVideoRoundedIcon color="secondary" />
          <Box>
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 700 }}>
              ویدئوی محصول
            </Typography>
            <Typography variant="body2" color="text.secondary">
              نمایش ویدئو در صورت نیاز
            </Typography>
          </Box>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 1.5, md: 2 }, pt: 0, pb: 1.5 }}>
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 9',
            borderRadius: 2,
            overflow: 'hidden',
            bgcolor: '#0F172A',
          }}
        >
          {!active ? (
            <Box
              role="button"
              tabIndex={0}
              aria-label={`پخش ویدئوی ${title}`}
              onClick={() => setActive(true)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') setActive(true);
              }}
              sx={{
                position: 'absolute',
                inset: 0,
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                color: 'common.white',
                background:
                  'linear-gradient(135deg, rgba(var(--mui-palette-primary-mainChannel) / 0.42), rgba(var(--mui-palette-secondary-mainChannel) / 0.38)), radial-gradient(circle at center, rgba(255,255,255,0.16), rgba(0,0,0,0.22))',
              }}
            >
              <PlayCircleFilledRoundedIcon sx={{ fontSize: 72, opacity: 0.92 }} />
            </Box>
          ) : resolved.kind === 'iframe' ? (
            <Box
              component="iframe"
              src={`${resolved.src}${resolved.src.includes('?') ? '&' : '?'}autoplay=1`}
              title={`ویدئوی ${title}`}
              allow="autoplay; encrypted-media; fullscreen"
              allowFullScreen
              loading="lazy"
              sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
            />
          ) : (
            <Box
              component="video"
              src={resolved.src}
              controls
              autoPlay
              playsInline
              sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
            />
          )}
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}
