'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Box, Dialog, IconButton, Portal } from '@mui/material';

type Props = {
  src?: string | null;
  alt?: string;
  width?: number;
  height?: number;
  /** Size (px) of the floating zoom preview / modal max. */
  zoom?: number;
  sx?: object;
  style?: CSSProperties;
};

const FALLBACK = '/placeholder.jpg';

/**
 * A thumbnail that magnifies on hover (desktop) or opens a full-screen modal on
 * tap (touch). The hover preview loads the full image, is rendered in a body
 * portal (so table-cell overflow never clips it), and is positioned so it never
 * runs off the screen edges. Reusable everywhere a variant image is shown.
 */
export default function ZoomableImage({
  src,
  alt = '',
  width = 40,
  height = 40,
  zoom = 320,
  sx,
  style,
}: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [open, setOpen] = useState(false);
  const [canHover, setCanHover] = useState(true);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    // Touch devices report "hover: none" → use tap-to-modal instead of preview.
    setCanHover(window.matchMedia('(hover: hover)').matches);
  }, []);

  const requestedUrl = src || FALLBACK;
  const url = failedSrc === requestedUrl ? FALLBACK : requestedUrl;

  function computePos() {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const margin = 12;
    let left = rect.right + margin;
    if (left + zoom > window.innerWidth) left = rect.left - zoom - margin; // flip to the other side
    if (left < margin) left = Math.max(margin, (window.innerWidth - zoom) / 2);
    let top = rect.top + rect.height / 2 - zoom / 2;
    top = Math.min(Math.max(margin, top), window.innerHeight - zoom - margin);
    setPos({ left, top });
  }

  function handleEnter() {
    if (!canHover) return;
    computePos();
    setHovering(true);
  }

  return (
    <>
      <Box
        ref={ref}
        component="img"
        src={url}
        onError={() => {
          if (url !== FALLBACK) setFailedSrc(requestedUrl);
        }}
        loading="lazy"
        alt={alt}
        onMouseEnter={handleEnter}
        onMouseLeave={() => setHovering(false)}
        onClick={(e) => {
          if (!canHover) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(true);
          }
        }}
        width={width}
        height={height}
        style={style}
        sx={{ borderRadius: 0.6, objectFit: 'cover', cursor: 'zoom-in', flexShrink: 0, ...sx }}
      />

      {hovering && canHover && (
        <Portal>
          <Box
            sx={{
              position: 'fixed',
              left: pos.left,
              top: pos.top,
              width: zoom,
              height: zoom,
              zIndex: (t) => t.zIndex.tooltip + 1,
              borderRadius: 1.5,
              overflow: 'hidden',
              boxShadow: 8,
              border: 2,
              borderColor: 'background.paper',
              bgcolor: 'background.paper',
              pointerEvents: 'none',
            }}
          >
            <Box
              component="img"
              src={url}
              alt={alt}
              sx={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                bgcolor: 'background.default',
              }}
            />
          </Box>
        </Portal>
      )}

      {!canHover && (
        <Dialog
          open={open}
          onClose={() => setOpen(false)}
          maxWidth={false}
          slotProps={{
            backdrop: {
              sx: {
                bgcolor: 'rgba(16,16,16,.34)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
              },
            },
            paper: {
              sx: {
                width: 'min(calc(100vw - 24px), 560px)',
                m: 1.5,
                borderRadius: 3,
                border: '1px solid',
                borderColor: 'divider',
                boxShadow: '0 28px 80px rgba(16,16,16,.24)',
                overflow: 'hidden',
                backgroundImage: 'none',
              },
            },
          }}
        >
          <Box sx={{ position: 'relative', lineHeight: 0, bgcolor: 'background.paper', p: 1 }}>
            <Box
              component="img"
              src={url}
              alt={alt}
              onClick={() => setOpen(false)}
              sx={{
                width: '100%',
                height: 'auto',
                display: 'block',
                cursor: 'zoom-out',
                bgcolor: 'background.default',
              }}
            />
            {/* Tapping the image already closed this, but nothing said so. On a
                phone a full-bleed photo with no visible exit reads as a dead end,
                so the affordance is now explicit as well as implicit. */}
            <IconButton
              aria-label="بستن تصویر"
              onClick={() => setOpen(false)}
              sx={{
                position: 'absolute',
                top: 8,
                insetInlineEnd: 8,
                width: 44,
                height: 44,
                bgcolor: 'rgba(255, 255, 255, 0.92)',
                border: '1px solid',
                borderColor: 'divider',
                '&:hover': { bgcolor: 'common.white' },
              }}
            >
              <CloseRoundedIcon sx={{ fontSize: 20 }} />
            </IconButton>
          </Box>
        </Dialog>
      )}
    </>
  );
}
