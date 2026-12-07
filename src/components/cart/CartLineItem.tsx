'use client';
import { useCartLineItemController } from './CartLineItem.cart-line-item-controller';
import { renderCartLineItem } from './CartLineItem.cart-line-item-view';

import { useMemo } from 'react';
import {
  Box,
  Grid,
  IconButton,
  Stack,
  TextField,
  Typography,
  InputAdornment,
  InputBase,
} from '@mui/material';

import { useCart, type CartLine } from '@/hooks/cart/useCart';
import type { CartAvailabilityRow } from '@/app/(public)/cart/actions';
export { formatToman } from './cart-money';

export const FALLBACK_IMAGE =
  'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2296%22 height=%2296%22 viewBox=%220 0 96 96%22%3E%3Crect width=%2296%22 height=%2296%22 rx=%2212%22 fill=%22%23f0f0f0%22/%3E%3Cpath d=%22M24 68h48a4 4 0 0 0 3.2-6.4l-16-21.333a4 4 0 0 0-6.4 0L36 60l-6.4-8.533a4 4 0 0 0-6.4 0L20 62a4 4 0 0 0 4 6Z%22 fill=%22%23d0d0d0%22/%3E%3Ccircle cx=%2236%22 cy=%2230%22 r=%228%22 fill=%22%23d0d0d0%22/%3E%3C/svg%3E';

export const QUANTITY_FORMATTER = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 3,
  minimumFractionDigits: 0,
});
export const formatQuantity = (value: number) => QUANTITY_FORMATTER.format(value);

export interface CartLineItemProps {
  line: CartLine;
  mode?: 'cart' | 'saved';
  /** Live server-side sellable stock, when the cart page has fetched it. */
  availability?: CartAvailabilityRow;
}

export default function CartLineItem({ line, mode = 'cart', availability }: CartLineItemProps) {
  const model = useCartLineItemController({ line, mode, availability });
  return renderCartLineItem(model);
}
