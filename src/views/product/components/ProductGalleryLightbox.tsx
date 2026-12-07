'use client';

import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Box, Dialog, IconButton, Stack, useMediaQuery, useTheme } from '@mui/material';
import Image from 'next/image';
import { useEffect, useState } from 'react';

import type { ProductVariantMedia } from '../data';
import { getThumbnailSource } from './view-client-helpers';

type ProductGalleryLightboxProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  media: ProductVariantMedia[];
  startIndex: number;
};

/** Shared chrome for the floating buttons; each one positions itself. */
const floatingButtonSx = {
  position: 'absolute',
  zIndex: 2,
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: 'divider',
  '&:hover': { bgcolor: 'background.paper' },
} as const;

/** Vertically centred on the image — used by the prev/next arrows. */
const navButtonSx = {
  ...floatingButtonSx,
  top: '50%',
  transform: 'translateY(-50%)',
} as const;

/**
 * Fullscreen image viewer — Digikala opens one when you click the main image.
 *
 * Click-to-zoom toggles a 2x scale with the transform origin set to wherever the
 * pointer landed, so zooming into a corner detail does not require a pan gesture.
 */
export default function ProductGalleryLightbox({
  open,
  onClose,
  title,
  media,
  startIndex,
}: ProductGalleryLightboxProps) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const [index, setIndex] = useState(startIndex);
  const [zoom, setZoom] = useState<{ on: boolean; x: number; y: number }>({
    on: false,
    x: 50,
    y: 50,
  });

  useEffect(() => {
    if (open) {
      setIndex(startIndex);
      setZoom({ on: false, x: 50, y: 50 });
    }
  }, [open, startIndex]);

  const step = (delta: number) => {
    setZoom({ on: false, x: 50, y: 50 });
    setIndex((current) => (current + delta + media.length) % media.length);
  };

  // Arrow keys are the expected way to move through a fullscreen viewer. RTL does
  // not flip `ArrowLeft`/`ArrowRight` key names, but the visual order is mirrored,
  // so left advances.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') step(1);
      if (event.key === 'ArrowRight') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, media.length]);

  const current = media[index];
  const source = current?.fullUrl ?? getThumbnailSource(current ?? {});

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      maxWidth={false}
      aria-label={`تصاویر ${title}`}
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: 'rgba(16,16,16,.34)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
          },
        },
        paper: {
          sx: {
            width: { xs: '100%', sm: 'min(calc(100vw - 24px), 1120px)' },
            height: { xs: '100%', sm: 'min(calc(100dvh - 24px), 760px)' },
            m: { xs: 0, sm: 1.5 },
            borderRadius: { xs: 0, sm: 2.5, md: 3 },
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 18px 52px rgba(var(--mui-palette-text-primaryChannel) / 0.2)',
            overflow: 'hidden',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <Box sx={{ position: 'relative', height: '100%', bgcolor: 'background.paper' }}>
        <IconButton
          aria-label="بستن"
          onClick={onClose}
          sx={{ ...floatingButtonSx, insetInlineEnd: 12, top: 12, width: 44, height: 44 }}
        >
          <CloseRoundedIcon />
        </IconButton>

        <Box
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setZoom((previous) => ({
              on: !previous.on,
              x: ((event.clientX - rect.left) / rect.width) * 100,
              y: ((event.clientY - rect.top) / rect.height) * 100,
            }));
          }}
          sx={{
            position: 'relative',
            height: '100%',
            overflow: 'hidden',
            cursor: zoom.on ? 'zoom-out' : 'zoom-in',
            bgcolor: 'grey.100',
          }}
        >
          {source ? (
            <Image
              key={source}
              alt={`${title} — تصویر ${index + 1}`}
              src={source}
              fill
              sizes="100vw"
              style={{
                objectFit: 'contain',
                padding: 'clamp(18px, 4vw, 64px)',
                transform: zoom.on ? 'scale(2)' : 'scale(1)',
                transformOrigin: `${zoom.x}% ${zoom.y}%`,
                transition: 'transform 220ms ease',
              }}
            />
          ) : null}
        </Box>

        {media.length > 1 ? (
          <>
            <IconButton
              aria-label="تصویر بعدی"
              onClick={() => step(1)}
              sx={{ ...navButtonSx, insetInlineStart: 12 }}
            >
              <ChevronRightRoundedIcon />
            </IconButton>
            <IconButton
              aria-label="تصویر قبلی"
              onClick={() => step(-1)}
              sx={{ ...navButtonSx, insetInlineEnd: 12 }}
            >
              <ChevronLeftRoundedIcon />
            </IconButton>

            <Stack
              direction="row"
              gap={1}
              sx={{
                position: 'absolute',
                insetInline: 0,
                bottom: 16,
                justifyContent: 'center',
                px: 2,
                overflowX: 'auto',
                scrollbarWidth: 'none',
                '&::-webkit-scrollbar': { display: 'none' },
              }}
            >
              {media.map((item, itemIndex) => (
                <Box
                  key={`${item.id}-${itemIndex}`}
                  component="button"
                  type="button"
                  aria-label={`تصویر ${itemIndex + 1}`}
                  aria-current={itemIndex === index ? 'true' : undefined}
                  onClick={() => {
                    setZoom({ on: false, x: 50, y: 50 });
                    setIndex(itemIndex);
                  }}
                  sx={{
                    position: 'relative',
                    width: 54,
                    height: 54,
                    flex: '0 0 auto',
                    p: 0.5,
                    borderRadius: 1,
                    overflow: 'hidden',
                    cursor: 'pointer',
                    bgcolor: 'background.paper',
                    border: '2px solid',
                    borderColor: itemIndex === index ? 'secondary.main' : 'divider',
                  }}
                >
                  <Image
                    alt=""
                    src={getThumbnailSource(item)}
                    fill
                    sizes="54px"
                    style={{ objectFit: 'contain', padding: 4 }}
                  />
                </Box>
              ))}
            </Stack>
          </>
        ) : null}
      </Box>
    </Dialog>
  );
}
