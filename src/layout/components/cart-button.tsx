'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCart } from '@/hooks/cart/useCart';
import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useEffect, useState, type MouseEvent } from 'react';
import CartPreview from './cart-preview';

function CartButtonShell() {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="مشاهده سبد خرید"
      className="h-11 w-11 rounded-full text-foreground hover:bg-muted"
    >
      <ShoppingBag size={23} />
    </Button>
  );
}

export default function CartButton() {
  const router = useRouter();
  const { itemsCount, lines, removeLine } = useCart();
  const [anchorEl, setAnchorEl] = useState<HTMLButtonElement | null>(null);
  const [hasMounted, setHasMounted] = useState(false);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  // The cart is restored from localStorage on the client. Render the stable shell
  // through hydration so its count cannot disagree with the server markup.
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (window.matchMedia('(max-width: 1199px)').matches) {
      setAnchorEl(null);
      router.push('/cart');
      return;
    }
    setAnchorEl(event.currentTarget);
  };

  if (!hasMounted) return <CartButtonShell />;

  return (
    <div className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleClick}
        aria-label="مشاهده سبد خرید"
        aria-haspopup={anchorEl ? 'dialog' : undefined}
        aria-expanded={Boolean(anchorEl)}
        aria-controls={anchorEl ? 'cart-preview' : undefined}
        title="سبد خرید"
        className="relative h-11 w-11 rounded-full text-foreground hover:bg-muted"
      >
        <ShoppingBag size={23} />
        {itemsCount > 0 ? (
          <Badge
            variant="destructive"
            aria-hidden="true"
            className="absolute -end-1 -top-1 min-w-5 rounded-full border-0 px-1 text-[11px] font-bold leading-4"
          >
            {itemsCount}
          </Badge>
        ) : null}
      </Button>

      <CartPreview
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        lines={lines}
        onRemove={removeLine}
      />
    </div>
  );
}
