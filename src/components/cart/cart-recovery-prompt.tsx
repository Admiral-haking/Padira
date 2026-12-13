'use client';

import { ShoppingBag, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useCart } from '@/hooks/cart/useCart';
import {
  CART_RECOVERY_DISMISSED_UNTIL_STORAGE_KEY,
  CART_UPDATED_AT_STORAGE_KEY,
} from './CartProvider';

const RECOVERY_AFTER_MS = 30 * 60 * 1000;
const DISMISS_FOR_MS = 6 * 60 * 60 * 1000;

function formatRelativeMinutes(updatedAt: number): string {
  const diffMinutes = Math.max(1, Math.round((Date.now() - updatedAt) / 60000));
  if (diffMinutes < 60) {
    return new Intl.NumberFormat('fa-IR').format(diffMinutes) + ' دقیقه قبل';
  }
  const diffHours = Math.max(1, Math.round(diffMinutes / 60));
  return new Intl.NumberFormat('fa-IR').format(diffHours) + ' ساعت قبل';
}

export default function CartRecoveryPrompt() {
  const { lines, itemsCount } = useCart();
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [updatedLabel, setUpdatedLabel] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!lines.length || pathname === '/cart') {
      setVisible(false);
      return;
    }

    const dismissedUntil = Number(
      window.localStorage.getItem(CART_RECOVERY_DISMISSED_UNTIL_STORAGE_KEY) ?? 0,
    );
    if (Number.isFinite(dismissedUntil) && dismissedUntil > Date.now()) {
      setVisible(false);
      return;
    }

    const updatedAt = Number(window.localStorage.getItem(CART_UPDATED_AT_STORAGE_KEY) ?? 0);
    if (!Number.isFinite(updatedAt) || updatedAt <= 0) {
      setVisible(false);
      return;
    }

    if (Date.now() - updatedAt < RECOVERY_AFTER_MS) {
      setVisible(false);
      return;
    }

    setUpdatedLabel(formatRelativeMinutes(updatedAt));
    setVisible(true);
  }, [lines.length, pathname]);

  if (!visible || !lines.length) {
    return null;
  }

  return (
    <aside
      aria-label="یادآور سبد خرید"
      aria-live="polite"
      className="fixed bottom-3 left-3 right-3 z-[1400] sm:bottom-6 sm:left-6 sm:right-auto sm:w-[360px]"
    >
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <ShoppingBag className="size-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-bold">سبد خرید شما هنوز محفوظ است</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {new Intl.NumberFormat('fa-IR').format(itemsCount)} آیتم از {updatedLabel} در سبد
                شما مانده است.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="بستن یادآور سبد خرید"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.localStorage.setItem(
                  CART_RECOVERY_DISMISSED_UNTIL_STORAGE_KEY,
                  String(Date.now() + DISMISS_FOR_MS),
                );
              }
              setVisible(false);
            }}
            className="size-10 shrink-0 rounded-full bg-background"
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <Button asChild className="w-full font-extrabold">
          <Link href="/cart">بازگشت به سبد خرید</Link>
        </Button>
      </div>
    </aside>
  );
}
