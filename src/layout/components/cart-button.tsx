'use client';

import { Badge, IconButton, NoSsr, Tooltip, useMediaQuery, type Theme } from '@mui/material';
import LocalMallOutlinedIcon from '@mui/icons-material/LocalMallOutlined';
import { useRouter } from 'next/navigation';
import { useState, type MouseEvent } from 'react';

import { useCart } from '@/hooks/cart/useCart';
import { SHELL_BREAKPOINT } from '@/theme/shell-tokens';
import CartPreview from './cart-preview';

function CartButtonShell() {
  return (
    <IconButton
      color="inherit"
      aria-label="مشاهده سبد خرید"
      sx={{ width: 44, height: 44, border: 0, bgcolor: 'transparent', boxShadow: 'none' }}
    >
      <LocalMallOutlinedIcon sx={{ fontSize: 25 }} />
    </IconButton>
  );
}

export default function CartButton() {
  const router = useRouter();
  const { itemsCount, lines, removeLine } = useCart();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  // The popover summarises the cart page; on a phone it would be smaller than the
  // page itself, so narrow screens keep navigating straight there.
  const isCompact = useMediaQuery((theme: Theme) => theme.breakpoints.down(SHELL_BREAKPOINT));

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    if (isCompact) {
      router.push('/cart');
      return;
    }
    setAnchorEl(event.currentTarget);
  };

  return (
    <NoSsr fallback={<CartButtonShell />}>
      <Tooltip title="سبد خرید">
        <IconButton
          color="inherit"
          onClick={handleClick}
          aria-label="مشاهده سبد خرید"
          aria-haspopup={isCompact ? undefined : 'dialog'}
          aria-expanded={anchorEl ? true : undefined}
          sx={{
            width: 44,
            height: 44,
            border: 0,
            bgcolor: 'transparent',
            boxShadow: 'none',
            '&:hover': { bgcolor: 'action.hover' },
          }}
        >
          <Badge
            color="primary"
            badgeContent={itemsCount > 0 ? itemsCount : null}
            overlap="circular"
            aria-hidden="true"
            sx={{
              '& .MuiBadge-badge': {
                minWidth: 18,
                height: 18,
                fontSize: 12,
                fontWeight: 800,
              },
            }}
          >
            <LocalMallOutlinedIcon sx={{ fontSize: 25 }} />
          </Badge>
        </IconButton>
      </Tooltip>

      <CartPreview
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        lines={lines}
        onRemove={removeLine}
      />
    </NoSsr>
  );
}
