import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { CloseRounded, OpenInNewRounded } from '@mui/icons-material';
import Link from 'next/link';
import { useState, type KeyboardEvent } from 'react';
import { axiosRequest } from '@/utils/axios-request';

type Props = {
  title: string;
  imageSrc?: string;
  fallbackImageSources?: string[];
  productId: number;
  siteProductSlug?: string;
  digikalaVariantId?: number;
};

export function DgkVariantTitleCell({
  title,
  imageSrc,
  fallbackImageSources = [],
  productId,
  siteProductSlug,
  digikalaVariantId,
}: Props) {
  const [gallery, setGallery] = useState<string[]>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [activeImage, setActiveImage] = useState(imageSrc || '');
  const [loading, setLoading] = useState(false);

  async function openGallery() {
    setGalleryOpen(true);
    if (gallery.length || loading) return;
    setLoading(true);
    try {
      const response = await axiosRequest(`/api/digikala/products/${productId}/images`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const body = await response.json();
      const images = Array.from(
        new Set([imageSrc, ...fallbackImageSources, ...(body?.gallery?.all ?? [])].filter(Boolean)),
      ) as string[];
      setGallery(images);
      setActiveImage(images[0] || '');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Stack direction="row" alignItems="center" gap={1}>
        <Box
          component="img"
          src={imageSrc}
          width={{ xs: 56, sm: 72 }}
          height={{ xs: 56, sm: 72 }}
          alt={title}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.visibility = 'hidden';
          }}
          onClick={() => void openGallery()}
          onKeyDown={(event: KeyboardEvent<HTMLImageElement>) => {
            if (event.key === 'Enter' || event.key === ' ') void openGallery();
          }}
          role="button"
          tabIndex={0}
          sx={{
            borderRadius: 1,
            objectFit: 'cover',
            flexShrink: 0,
            bgcolor: 'action.hover',
            cursor: 'zoom-in',
            transition: 'transform 160ms ease, box-shadow 160ms ease',
            '&:hover, &:focus-visible': { transform: 'scale(1.7)', zIndex: 2, boxShadow: 6 },
          }}
        />
        <Stack sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            variant="body2"
            color="text.primary"
            component={Link}
            target="_blank"
            href={
              siteProductSlug
                ? `/product/${siteProductSlug}`
                : `https://www.digikala.com/product/dkp-${productId}/`
            }
            sx={{
              display: '-webkit-box',
              overflow: 'hidden',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: { xs: 3, sm: 4 },
              lineHeight: 1.6,
              minWidth: 0,
              overflowWrap: 'anywhere',
            }}
          >
            {title}
          </Typography>
          <Stack direction="row" gap={0.5} flexWrap="wrap" mt={0.5}>
            <Button
              size="small"
              component={Link}
              href={`https://seller.digikala.com/pwa/product/${productId}/variant${digikalaVariantId ? `?variantId=${digikalaVariantId}` : ''}`}
              target="_blank"
              endIcon={<OpenInNewRounded fontSize="inherit" />}
            >
              مشاهده در دیجی‌کالا
            </Button>
            <Button size="small" onClick={() => void openGallery()} disabled={loading}>
              {loading ? 'در حال دریافت تصاویر…' : 'گالری تصاویر'}
            </Button>
          </Stack>
        </Stack>
      </Stack>
      <Dialog open={galleryOpen} onClose={() => setGalleryOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ pr: 7 }}>
          {title}
          <IconButton
            aria-label="بستن"
            onClick={() => setGalleryOpen(false)}
            sx={{ position: 'absolute', right: 12, top: 10 }}
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {activeImage && (
            <Box
              component="img"
              src={activeImage}
              alt={title}
              sx={{
                display: 'block',
                width: '100%',
                maxHeight: '65dvh',
                objectFit: 'contain',
                borderRadius: 2,
              }}
            />
          )}
          <Stack direction="row" gap={1} flexWrap="wrap" mt={2}>
            {gallery.map((image, index) => (
              <Box
                key={`${image}-${index}`}
                component="img"
                src={image}
                alt={`${title} تصویر ${index + 1}`}
                onClick={() => setActiveImage(image)}
                sx={{
                  width: 72,
                  height: 72,
                  objectFit: 'cover',
                  borderRadius: 1,
                  cursor: 'pointer',
                  border: image === activeImage ? 2 : 1,
                  borderColor: image === activeImage ? 'primary.main' : 'divider',
                }}
              />
            ))}
          </Stack>
        </DialogContent>
      </Dialog>
    </>
  );
}
