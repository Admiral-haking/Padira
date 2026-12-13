'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Trash2 } from 'lucide-react';
import Link from 'next/link';

import type { CartLine } from '@/hooks/cart/useCart';

/** Lines shown before the list defers to the cart page. */
const PREVIEW_LIMIT = 4;

const FORMATTER = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

/**
 * Same formula the cart page uses (`CartLineItem` controller): the per-unit offer
 * comes off the base price, then multiplies by the quantity — which lives in
 * `qty` for fixed lines and `requestedQty` for per-unit ones. Duplicating the
 * shape here would let the preview disagree with the cart it previews.
 */
export function lineUnitPrice(line: CartLine): number {
  return (line.unitPriceBase ?? 0) - (line.variantOfferAmount ?? 0);
}

export function lineQuantity(line: CartLine): number {
  return line.priceModel === 'per_unit' ? (line.requestedQty ?? 0) : (line.qty ?? 1);
}

export function lineSubtotal(line: CartLine): number {
  return lineUnitPrice(line) * lineQuantity(line);
}

type CartPreviewProps = {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  lines: CartLine[];
  onRemove: (variantId: string) => void;
};

/**
 * Cart preview popover, opened from the header cart button on desktop.
 *
 * The non-modal panel remains attached to its trigger, closes on Escape or an
 * outside click, and leaves focus on the trigger when dismissed.
 */
export default function CartPreview({ anchorEl, onClose, lines, onRemove }: CartPreviewProps) {
  const previewRef = useRef<HTMLDivElement>(null);
  const total = lines.reduce((sum, line) => sum + lineSubtotal(line), 0);
  const visible = lines.slice(0, PREVIEW_LIMIT);
  const hiddenCount = lines.length - visible.length;

  useEffect(() => {
    if (!anchorEl) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (previewRef.current?.contains(target) || anchorEl.contains(target)) return;
      onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [anchorEl, onClose]);

  if (!anchorEl) return null;

  return (
    <div
      ref={previewRef}
      id="cart-preview"
      role="dialog"
      aria-modal="false"
      aria-labelledby="cart-preview-title"
      tabIndex={-1}
      className="absolute start-0 top-full z-[1300] mt-2 w-[360px] max-w-[calc(100vw-24px)] rounded-lg border border-border bg-popover p-3.5 text-popover-foreground shadow-sm outline-none"
    >
      <div className="space-y-2.5">
        <h2 id="cart-preview-title" className="text-sm font-extrabold">
          سبد خرید
        </h2>

        {lines.length === 0 ? (
          <p className="py-1.5 text-[13px] text-muted-foreground">سبد خرید شما خالی است.</p>
        ) : (
          <>
            <div className="divide-y divide-border">
              {visible.map((line) => (
                <div
                  key={line.variantId}
                  className="flex items-start gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product/${line.productSlug}`}
                      onClick={onClose}
                      className="block overflow-hidden text-ellipsis whitespace-nowrap text-[12.5px] font-semibold text-foreground no-underline hover:text-secondary"
                    >
                      {line.title}
                    </Link>
                    <p className="mt-0.5 text-[11.5px] text-muted-foreground">
                      {`${FORMATTER.format(lineQuantity(line))} × ${FORMATTER.format(Math.max(0, lineUnitPrice(line)))} تومان`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`حذف ${line.title} از سبد`}
                    onClick={() => onRemove(line.variantId)}
                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 size={18} />
                  </Button>
                </div>
              ))}
            </div>

            {hiddenCount > 0 ? (
              <p className="text-[11.5px] text-muted-foreground">
                {`و ${FORMATTER.format(hiddenCount)} کالای دیگر`}
              </p>
            ) : null}

            <Separator />

            <div className="flex items-baseline justify-between">
              <span className="text-[12.5px] text-muted-foreground">جمع سبد</span>
              <span className="text-[15px] font-black">
                {`${FORMATTER.format(Math.max(0, total))} تومان`}
              </span>
            </div>
          </>
        )}

        <Button asChild variant="secondary" className="w-full text-[13.5px] font-extrabold">
          <Link href="/cart" onClick={onClose}>
            {lines.length === 0 ? 'رفتن به فروشگاه' : 'مشاهده سبد و پرداخت'}
          </Link>
        </Button>
      </div>
    </div>
  );
}
