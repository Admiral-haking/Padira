'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import TrendingDownRoundedIcon from '@mui/icons-material/TrendingDownRounded';
import type { InvoiceLineView } from './InvoiceLinesTable';
import { formatToman } from '../constants';
import {
  type SnappPayUpdatePayload,
  type SnappPayUpdateSummary,
  toNonNegativeInt,
  toPositiveInt,
  seedDraft,
} from './snapppay-update-helpers';
import { SnappPayUpdateDialogProps } from './SnappPayUpdateDialog';

export function useSnappPayUpdateDialogController({
  open,
  lines,
  defaultCartId,
  defaultDiscountAmountToman,
  defaultExternalSourceAmountToman,
  defaultShippingAmountToman,
  defaultTaxAmountToman,
  initialPayload,
  originalAmountToman,
  isSubmitting,
  onClose,
  onSubmit,
}: SnappPayUpdateDialogProps) {
  const [draft, setDraft] = useState<SnappPayUpdatePayload>(() =>
    seedDraft({
      initialPayload,
      lines,
      defaultCartId,
      defaultDiscountAmountToman,
      defaultExternalSourceAmountToman,
      defaultShippingAmountToman,
      defaultTaxAmountToman,
    }),
  );
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Keep the latest seed inputs in a ref so re-seeding reads current props
  // without making them effect dependencies (which would wipe edits mid-typing,
  // since the parent rebuilds `initialPayload` on every render).
  const seedInputsRef = useRef({
    initialPayload,
    lines,
    defaultCartId,
    defaultDiscountAmountToman,
    defaultExternalSourceAmountToman,
    defaultShippingAmountToman,
    defaultTaxAmountToman,
  });
  seedInputsRef.current = {
    initialPayload,
    lines,
    defaultCartId,
    defaultDiscountAmountToman,
    defaultExternalSourceAmountToman,
    defaultShippingAmountToman,
    defaultTaxAmountToman,
  };

  // Re-seed the form only when the dialog opens, not on every prop change.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setDraft(seedDraft(seedInputsRef.current));
      setShowAdvanced(false);
    }
    wasOpenRef.current = open;
  }, [open]);

  const firstCart = draft.cartList[0];

  const summary = useMemo(() => {
    const carts = draft.cartList.map((cart) => {
      const itemsSubtotal = cart.cartItems.reduce(
        (total, item) =>
          total + toPositiveInt(item.count, 1) * toNonNegativeInt(item.amountToman, 0),
        0,
      );
      // Shipping/tax are always part of the cart total (reported as included,
      // matching the token's totalAmount = items + shipping + tax).
      const total =
        itemsSubtotal +
        toNonNegativeInt(cart.shippingAmountToman, 0) +
        toNonNegativeInt(cart.taxAmountToman, 0);
      return { itemsSubtotal, total };
    });

    const cartsTotalToman = carts.reduce((total, cart) => total + cart.total, 0);
    const amountToman =
      cartsTotalToman -
      toNonNegativeInt(draft.discountAmountToman, 0) -
      toNonNegativeInt(draft.externalSourceAmountToman, 0);

    return {
      amountToman,
      cartsTotalToman,
      originalAmountToman: toNonNegativeInt(originalAmountToman, 0),
      itemsSubtotalToman: carts[0]?.itemsSubtotal ?? 0,
    };
  }, [draft, originalAmountToman]);

  const validationError = useMemo(() => {
    if (!firstCart) {
      return 'سبد خرید برای آپدیت تعریف نشده است.';
    }
    if (!firstCart.cartItems.length) {
      return 'حداقل یک آیتم باید در سبد بماند.';
    }

    for (const item of firstCart.cartItems) {
      if (!item.name.trim()) {
        return 'نام آیتم نمی‌تواند خالی باشد.';
      }
      if (!Number.isFinite(item.count) || toPositiveInt(item.count, 0) < 1) {
        return 'تعداد هر آیتم باید حداقل 1 باشد.';
      }
      if (!Number.isFinite(item.amountToman) || toNonNegativeInt(item.amountToman, -1) < 0) {
        return 'مبلغ واحد آیتم باید معتبر باشد.';
      }
      if (toNonNegativeInt(item.amountToman, 0) <= 0) {
        return 'برای حذف کامل یک آیتم، آن را از cartItems حذف کنید؛ مبلغ واحد صفر ارسال نمی‌شود.';
      }
      if (!item.category.trim()) {
        return 'دسته‌بندی آیتم نمی‌تواند خالی باشد.';
      }
      if (!Number.isFinite(item.commissionType) || toPositiveInt(item.commissionType, 0) < 1) {
        return 'نوع کمیسیون باید عدد مثبت باشد.';
      }
    }

    if (summary.amountToman <= 0) {
      return 'مبلغ نهایی آپدیت باید بیشتر از صفر باشد.';
    }

    if (summary.amountToman >= summary.originalAmountToman) {
      return 'طبق مستندات اسنپ‌پی، مبلغ آپدیت باید کمتر از مبلغ اولیه سفارش باشد.';
    }

    return null;
  }, [firstCart, summary]);

  const setCart = (
    updater: (
      current: SnappPayUpdatePayload['cartList'][number],
    ) => SnappPayUpdatePayload['cartList'][number],
  ) => {
    setDraft((current) => {
      const cart = current.cartList[0];
      if (!cart) {
        return current;
      }
      return {
        ...current,
        cartList: [updater(cart)],
      };
    });
  };

  const addItem = () => {
    setCart((cart) => ({
      ...cart,
      cartItems: [
        ...cart.cartItems,
        {
          id: cart.cartItems.length + 1,
          name: '',
          count: 1,
          amountToman: 0,
          category: 'general',
          commissionType: 100,
        },
      ],
    }));
  };

  // Sum of gross item prices (count × unit amount) for a cart.
  const cartGross = (cart: SnappPayUpdatePayload['cartList'][number]) =>
    cart.cartItems.reduce(
      (total, item) => total + toPositiveInt(item.count, 1) * toNonNegativeInt(item.amountToman, 0),
      0,
    );

  // When items are removed/reduced, scale the order discount proportionally to
  // the remaining gross. This keeps per-unit prices at their real cart value
  // (what the token sent) while crediting the customer fairly, and guarantees
  // the discount can never exceed the cart — so SnappPay's two-step reduction
  // always stays valid.
  const scaleDiscount = (prevGross: number, nextGross: number, prevDiscount: number) =>
    prevGross > 0 ? Math.min(nextGross, Math.round((prevDiscount * nextGross) / prevGross)) : 0;

  const removeItem = (index: number) => {
    setDraft((current) => {
      const cart = current.cartList[0];
      if (!cart) return current;
      const prevGross = cartGross(cart);
      const nextCart = {
        ...cart,
        cartItems: cart.cartItems.filter((_, itemIndex) => itemIndex !== index),
      };
      return {
        ...current,
        discountAmountToman: scaleDiscount(
          prevGross,
          cartGross(nextCart),
          toNonNegativeInt(current.discountAmountToman, 0),
        ),
        cartList: [nextCart],
      };
    });
  };

  const updateItem = (
    index: number,
    patch: Partial<SnappPayUpdatePayload['cartList'][number]['cartItems'][number]>,
  ) => {
    setDraft((current) => {
      const cart = current.cartList[0];
      if (!cart) return current;
      const prevGross = cartGross(cart);
      const nextCart = {
        ...cart,
        cartItems: cart.cartItems.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...patch } : item,
        ),
      };
      // Only a quantity change reduces the cart; a price edit must not move the
      // discount (per-unit price stays the real cart value).
      const discountAmountToman = Object.prototype.hasOwnProperty.call(patch, 'count')
        ? scaleDiscount(
            prevGross,
            cartGross(nextCart),
            toNonNegativeInt(current.discountAmountToman, 0),
          )
        : current.discountAmountToman;
      return { ...current, discountAmountToman, cartList: [nextCart] };
    });
  };

  const handleSubmit = () => {
    if (validationError || !firstCart) {
      return;
    }

    const payload: SnappPayUpdatePayload = {
      discountAmountToman: toNonNegativeInt(draft.discountAmountToman, 0),
      externalSourceAmountToman: toNonNegativeInt(draft.externalSourceAmountToman, 0),
      cartList: [
        {
          cartId: firstCart.cartId,
          isShipmentIncluded: true,
          isTaxIncluded: true,
          shippingAmountToman: toNonNegativeInt(firstCart.shippingAmountToman, 0),
          taxAmountToman: toNonNegativeInt(firstCart.taxAmountToman, 0),
          cartItems: firstCart.cartItems.map((item, index) => ({
            id: item.id || index + 1,
            name: item.name.trim(),
            count: toPositiveInt(item.count, 1),
            amountToman: toNonNegativeInt(item.amountToman, 0),
            category: item.category.trim() || 'general',
            commissionType: toPositiveInt(item.commissionType, 100),
          })),
        },
      ],
    };

    onSubmit(payload, {
      amountToman: summary.amountToman,
      cartsTotalToman: summary.cartsTotalToman,
      originalAmountToman: summary.originalAmountToman,
    });
  };

  const reduction = summary.originalAmountToman - summary.amountToman;
  const amountValid = summary.amountToman > 0 && summary.amountToman < summary.originalAmountToman;
  const amountTone = amountValid ? 'success' : 'warning';

  return {
    open,
    lines,
    defaultCartId,
    defaultDiscountAmountToman,
    defaultExternalSourceAmountToman,
    defaultShippingAmountToman,
    defaultTaxAmountToman,
    initialPayload,
    originalAmountToman,
    isSubmitting,
    onClose,
    onSubmit,
    draft,
    setDraft,
    showAdvanced,
    setShowAdvanced,
    seedInputsRef,
    wasOpenRef,
    firstCart,
    summary,
    validationError,
    setCart,
    addItem,
    removeItem,
    updateItem,
    handleSubmit,
    reduction,
    amountValid,
    amountTone,
  };
}
