'use client';

import { IconButton, NoSsr, Tooltip, useMediaQuery, type Theme } from '@mui/material';
import LocalMallOutlinedIcon from '@mui/icons-material/LocalMallOutlined';
import { useRouter } from 'next/navigation';
import { useState, type MouseEvent } from 'react';

import { useCart } from '@/hooks/cart/useCart';
import { SHELL_BREAKPOINT } from '@/theme/shell-tokens';
import CartPreview from './cart-preview';
import { Badge } from '@/components/ui/badge';
import { Button as ShadcnButton } from '@/components/ui/button';

function CartButtonShell() {
  return (
    <ShadcnButton
      variant="ghost"
      size="icon"
      aria-label="مشاهده سبد خرید"
      className="h-11 w-11 rounded-full text-foreground hover:bg-muted"
    >
      <LocalMallOutlinedIcon sx={{ fontSize: 25 }} />
    </ShadcnButton>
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
        <ShadcnButton
          variant="ghost"
          size="icon"
          onClick={handleClick}
          aria-label="مشاهده سبد خرید"
          aria-haspopup={isCompact ? undefined : 'dialog'}
          aria-expanded={anchorEl ? true : undefined}
          className="relative h-11 w-11 rounded-full text-foreground hover:bg-muted"
        >
          <LocalMallOutlinedIcon sx={{ fontSize: 25 }} />
          {itemsCount > 0 ? (
            <Badge
              variant="destructive"
              aria-hidden="true"
              className="absolute -end-1 -top-1 min-w-5 rounded-full border-0 px-1 text-[11px] font-bold leading-4"
            >
              {itemsCount}
            </Badge>
          ) : null}
        </ShadcnButton>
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
