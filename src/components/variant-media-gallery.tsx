'use client';

import { useState } from 'react';
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Stack, Tooltip } from '@mui/material';
import { CloseRounded, CollectionsRounded } from '@mui/icons-material';

import ZoomableImage from './zoomable-image';

type Props = {
  mediaIds?: string[];
  alt: string;
  size?: number;
};

/** Variant thumbnail with a portal-based hover zoom and an accessible gallery. */
export default function VariantMediaGallery({ mediaIds = [], alt, size = 48 }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ids = Array.from(new Set(mediaIds.filter(Boolean)));
  const urls = ids.map((id) => `/api/media/${id}`);
  const primary = urls[0];

  if (!primary) return <ZoomableImage alt={alt} width={size} height={size} />;

  return (
    <Stack sx={{ position: 'relative', flexShrink: 0 }} alignItems="center">
      <ZoomableImage src={primary} width={size} height={size} alt={alt} zoom={360} />
      <Tooltip title={`مشاهده ${urls.length.toLocaleString('fa-IR')} تصویر`}>
        <IconButton
          size="small"
          aria-label={`گالری تصاویر ${alt}`}
          onClick={() => {
            setActive(0);
            setOpen(true);
          }}
          sx={{
            position: 'absolute',
            right: -7,
            bottom: -7,
            width: 25,
            height: 25,
            bgcolor: 'background.paper',
            boxShadow: 2,
            '&:hover': { bgcolor: 'background.paper' },
          }}
        >
          <CollectionsRounded sx={{ fontSize: 15 }} />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ pr: 7 }}>{alt}</DialogTitle>
        <IconButton
          aria-label="بستن گالری"
          onClick={() => setOpen(false)}
          sx={{ position: 'absolute', top: 10, right: 10 }}
        >
          <CloseRounded />
        </IconButton>
        <DialogContent>
          <Box
            component="img"
            src={urls[active] || primary}
            alt={`${alt} تصویر ${active + 1}`}
            sx={{
              width: '100%',
              height: 'min(62dvh, 560px)',
              objectFit: 'contain',
              borderRadius: 2,
              bgcolor: 'action.hover',
            }}
          />
          <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2 }}>
            {urls.map((url, index) => (
              <Box
                key={url}
                component="img"
                src={url}
                alt={`${alt} تصویر ${index + 1}`}
                onClick={() => setActive(index)}
                sx={{
                  width: 64,
                  height: 64,
                  objectFit: 'cover',
                  borderRadius: 1,
                  cursor: 'pointer',
                  border: 2,
                  borderColor: index === active ? 'primary.main' : 'transparent',
                }}
              />
            ))}
          </Stack>
        </DialogContent>
      </Dialog>
    </Stack>
  );
}
