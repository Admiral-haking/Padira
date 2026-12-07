'use client';

import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined';
import { IconButton, Stack, Tooltip } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

import { useWishlist } from '@/hooks/useWishlist';

type ProductGalleryActionsProps = {
  productId: string;
  title: string;
};

const buttonSx = {
  width: 40,
  height: 40,
  bgcolor: 'background.paper',
  border: 0,
  boxShadow: '0 10px 15px -3px rgba(0,0,0,.1), 0 4px 6px -4px rgba(0,0,0,.1)',
  color: 'text.secondary',
  '&:hover': { bgcolor: 'background.paper', color: 'text.primary' },
} as const;

/**
 * Share and wishlist buttons floating over the gallery, where Digikala puts them.
 *
 * Share moved here from `ProductHeader`, which the redesign retired — the old
 * header row put a labelled "اشتراک‌گذاری" button next to the h1 and pushed the
 * title off its own line on narrow screens.
 */
export default function ProductGalleryActions({ productId, title }: ProductGalleryActionsProps) {
  const { idSet, toggle } = useWishlist();
  const [shareStatus, setShareStatus] = useState('');
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSaved = idSet.has(productId);

  useEffect(
    () => () => {
      if (statusTimer.current) clearTimeout(statusTimer.current);
    },
    [],
  );

  const showShareStatus = (message: string) => {
    setShareStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setShareStatus(''), 2500);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, url: window.location.href });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      showShareStatus('لینک محصول کپی شد');
    } catch (error) {
      // Dismissing the native share sheet rejects with AbortError — not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      showShareStatus('امکان اشتراک‌گذاری فعلاً وجود ندارد');
    }
  };

  return (
    <Stack spacing={1.5} sx={{ position: 'absolute', insetInlineStart: 24, top: 40, zIndex: 1 }}>
      <Tooltip title={shareStatus || 'اشتراک‌گذاری'} placement="left" arrow>
        <IconButton aria-label="اشتراک‌گذاری محصول" onClick={handleShare} sx={buttonSx}>
          <ShareOutlinedIcon sx={{ fontSize: 19 }} />
        </IconButton>
      </Tooltip>

      <Tooltip
        title={isSaved ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
        placement="left"
        arrow
      >
        <IconButton
          aria-label={isSaved ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
          aria-pressed={isSaved}
          onClick={() => void toggle(productId)}
          sx={{ ...buttonSx, color: isSaved ? 'error.main' : buttonSx.color }}
        >
          {isSaved ? (
            <FavoriteRoundedIcon sx={{ fontSize: 19 }} />
          ) : (
            <FavoriteBorderRoundedIcon sx={{ fontSize: 19 }} />
          )}
        </IconButton>
      </Tooltip>

      {/* Screen-reader channel for the clipboard fallback — the tooltip alone is
          not announced when the click came from a pointer. */}
      <output
        aria-live="polite"
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
        }}
      >
        {shareStatus}
      </output>
    </Stack>
  );
}
