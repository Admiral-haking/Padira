'use client';

import { Box, Button, Stack, Typography } from '@mui/material';
import { ThreeDRotationRounded } from '@mui/icons-material';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { useState } from 'react';

import type { ProductVariantMedia } from '../data';
import ProductGalleryActions from './ProductGalleryActions';
import ProductGalleryLightbox from './ProductGalleryLightbox';
import ProductGalleryPager from './ProductGalleryPager';
import type { Product3DConfig } from './Product3DViewer';
import { getThumbnailSource } from './view-client-helpers';

// Three.js is only needed after the shopper explicitly chooses the 3D view.
// Keeping it out of the initial product bundle improves first interaction for
// the much larger set of products that only have regular images.
const Product3DViewer = dynamic(() => import('./Product3DViewer'), {
  ssr: false,
  loading: () => <Box sx={{ width: '100%', height: '100%', bgcolor: 'grey.100' }} />,
});

type ProductGalleryProps = {
  title: string;
  productId: string;
  activeImage: string;
  thumbnails: ProductVariantMedia[];
  onThumbnailClick: (media: ProductVariantMedia) => void;
  model3d?: Product3DConfig;
};

/**
 * Product gallery — Digikala's layout: a vertical thumbnail rail beside the main
 * image on desktop, a swipe pager on mobile, and a fullscreen viewer on click.
 *
 * The rail is first in DOM order so RTL places it against the page edge, with the
 * main image inline-end of it. The old layout ran thumbnails as a horizontal strip
 * *under* the image, which cost a row of vertical space in the one column that
 * competes with the buy box for above-the-fold real estate.
 */
export default function ProductGallery({
  title,
  productId,
  activeImage,
  thumbnails,
  onThumbnailClick,
  model3d,
}: ProductGalleryProps) {
  const [mode, setMode] = useState<'images' | '3d'>('images');
  const [lightbox, setLightbox] = useState<{ open: boolean; index: number }>({
    open: false,
    index: 0,
  });

  const activeIndex = Math.max(
    0,
    thumbnails.findIndex((media) => (media.fullUrl ?? getThumbnailSource(media)) === activeImage),
  );

  // A variant can have no media rows at all, in which case the parent resolves
  // `activeImage` to the placeholder. The desktop branch renders that directly,
  // but the pager and the lightbox iterate `thumbnails` — without this they would
  // render an empty box and an empty viewer respectively.
  const slides: ProductVariantMedia[] = thumbnails.length
    ? thumbnails
    : [{ id: 'placeholder', fullUrl: activeImage, previewUrl: activeImage }];

  const openLightbox = (index: number) => setLightbox({ open: true, index });

  return (
    <>
      {/* Mobile: swipe pager. */}
      <Box sx={{ display: { xs: 'block', md: 'none' }, position: 'relative' }}>
        <ProductGalleryActions productId={productId} title={title} />
        {model3d ? (
          <Button
            variant={mode === '3d' ? 'contained' : 'outlined'}
            startIcon={<ThreeDRotationRounded />}
            onClick={() => setMode((current) => (current === '3d' ? 'images' : '3d'))}
            sx={{ position: 'absolute', zIndex: 3, top: 10, insetInlineStart: 10, minHeight: 44 }}
          >
            {mode === '3d' ? 'نمایش تصاویر' : 'نمایش سه‌بعدی'}
          </Button>
        ) : null}
        {mode === '3d' && model3d ? (
          <Box sx={{ height: 'min(100vw, 500px)', minHeight: 320, overflow: 'hidden' }}>
            <Product3DViewer title={title} config={model3d} />
          </Box>
        ) : (
          <ProductGalleryPager title={title} media={slides} onOpen={openLightbox} />
        )}
      </Box>

      {/* Desktop: rail + main image. */}
      <Stack direction="row" gap={1.25} sx={{ display: { xs: 'none', md: 'flex' }, minWidth: 0 }}>
        {thumbnails.length > 1 || model3d ? (
          <GalleryThumbnailRail
            thumbnails={thumbnails}
            activeIndex={activeIndex}
            mode={mode}
            show3D={Boolean(model3d)}
            onSelect={(media) => {
              setMode('images');
              onThumbnailClick(media);
            }}
            onShow3D={() => setMode('3d')}
          />
        ) : null}

        {/*
          The actions are a SIBLING of the zoom button, not a child. Nesting them
          inside it would be invalid HTML (interactive content inside a button)
          and every click on share or wishlist would also open the lightbox.
        */}
        <Box sx={{ position: 'relative', flex: 1, minWidth: 0 }}>
          <ProductGalleryActions productId={productId} title={title} />
          {mode === '3d' && model3d ? (
            <Box
              sx={{
                width: '100%',
                aspectRatio: '5 / 6',
                maxWidth: 600,
                maxHeight: 720,
                mx: 'auto',
                overflow: 'hidden',
              }}
            >
              <Product3DViewer title={title} config={model3d} />
            </Box>
          ) : (
            <Box
              component="button"
              type="button"
              onClick={() => openLightbox(activeIndex)}
              aria-label="بزرگ‌نمایی تصویر محصول"
              sx={{
                position: 'relative',
                display: 'block',
                width: '100%',
                aspectRatio: '5 / 6',
                maxWidth: 600,
                maxHeight: 720,
                mx: 'auto',
                border: 0,
                borderRadius: 0,
                overflow: 'hidden',
                bgcolor: 'grey.50',
                cursor: 'zoom-in',
                p: 0,
                '& img': { transition: 'transform 320ms ease' },
                '@media (hover: hover)': { '&:hover img': { transform: 'scale(1.08)' } },
                '@media (prefers-reduced-motion: reduce)': {
                  '& img': { transition: 'none' },
                  '&:hover img': { transform: 'none' },
                },
              }}
            >
              <Image
                key={activeImage}
                alt={title}
                src={activeImage}
                fill
                priority
                sizes="(max-width: 899px) 100vw, (max-width: 1535px) 40vw, 600px"
                style={{ objectFit: 'contain', padding: 'clamp(2px, 0.8vw, 10px)' }}
              />
            </Box>
          )}
        </Box>
      </Stack>

      <ProductGalleryLightbox
        open={lightbox.open}
        onClose={() => setLightbox((previous) => ({ ...previous, open: false }))}
        title={title}
        media={slides}
        startIndex={lightbox.index}
      />
    </>
  );
}

function GalleryThumbnailRail({
  thumbnails,
  activeIndex,
  mode,
  show3D,
  onSelect,
  onShow3D,
}: {
  thumbnails: ProductVariantMedia[];
  activeIndex: number;
  mode: 'images' | '3d';
  show3D: boolean;
  onSelect: (media: ProductVariantMedia) => void;
  onShow3D: () => void;
}) {
  return (
    <Stack
      role="list"
      aria-label="تصاویر محصول"
      gap={1}
      sx={{
        flex: '0 0 auto',
        maxHeight: 460,
        overflowY: 'auto',
        pl: 0.25,
        scrollbarWidth: 'thin',
      }}
    >
      {thumbnails.map((media, index) => {
        const thumbSrc = getThumbnailSource(media);
        const isActive = index === activeIndex;
        return (
          <Box
            component="button"
            type="button"
            role="listitem"
            key={`${media.id}-${index}`}
            onClick={() => {
              onSelect(media);
            }}
            onMouseEnter={() => {
              onSelect(media);
            }}
            aria-label={`نمایش تصویر ${index + 1} از ${thumbnails.length}`}
            aria-current={isActive ? 'true' : undefined}
            sx={{
              position: 'relative',
              width: 62,
              height: 62,
              flex: '0 0 auto',
              p: 0.5,
              borderRadius: 1,
              overflow: 'hidden',
              bgcolor: 'grey.50',
              border: '2px solid',
              borderColor: isActive ? 'secondary.main' : 'divider',
              cursor: 'pointer',
              transition: 'border-color 160ms ease',
              '&:hover': { borderColor: 'text.primary' },
              '&:focus-visible': { outline: '3px solid', outlineColor: 'info.main' },
            }}
          >
            <Image
              alt=""
              src={thumbSrc}
              fill
              sizes="62px"
              style={{ objectFit: 'contain', padding: 2 }}
            />
          </Box>
        );
      })}
      {show3D ? (
        <Box
          component="button"
          type="button"
          onClick={onShow3D}
          aria-label="نمایش سه‌بعدی کالا"
          aria-current={mode === '3d' ? 'true' : undefined}
          sx={{
            width: 62,
            height: 62,
            flex: '0 0 auto',
            display: 'grid',
            placeItems: 'center',
            p: 0.5,
            borderRadius: 1,
            bgcolor: mode === '3d' ? 'secondary.main' : 'background.paper',
            color: mode === '3d' ? 'secondary.contrastText' : 'text.primary',
            border: '2px solid',
            borderColor: mode === '3d' ? 'secondary.main' : 'divider',
            cursor: 'pointer',
          }}
        >
          <Stack spacing={0} alignItems="center">
            <ThreeDRotationRounded fontSize="small" />
            <Typography sx={{ fontSize: 12, fontWeight: 900 }}>۳۶۰°</Typography>
          </Stack>
        </Box>
      ) : null}
    </Stack>
  );
}
