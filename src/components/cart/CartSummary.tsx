'use client';
import { useCartSummaryController } from './CartSummary.cart-summary-controller';
import { renderCartSummary } from './CartSummary.cart-summary-view';

import type { ReactNode } from 'react';
import { CartSummaryLine } from './CartSummaryLine';

export default function CartSummary({ show, action }: { show: boolean; action: ReactNode }) {
  const model = useCartSummaryController({ show, action });
  return renderCartSummary(model);
}

export const Line = CartSummaryLine;
