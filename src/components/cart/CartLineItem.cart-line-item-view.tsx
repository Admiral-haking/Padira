'use client';
import { useMemo } from 'react';
import { Box, IconButton, Stack, Typography, InputAdornment, InputBase, Chip } from '@mui/material';
import { useCart, type CartLine } from '@/hooks/cart/useCart';
import {
  FALLBACK_IMAGE,
  formatToman,
  QUANTITY_FORMATTER,
  formatQuantity,
  CartLineItemProps,
} from './CartLineItem';

import type { useCartLineItemController } from './CartLineItem.cart-line-item-controller';
import { CartStockNotice } from './CartStockNotice';

type Model = ReturnType<typeof useCartLineItemController>;

export function renderCartLineItem(model: Model) {
  const {
    line,
    mode,
    updateQty,
    updateRequestedQty,
    removeLine,
    saveForLater,
    moveSavedToCart,
    removeSavedLine,
    effectiveUnitPrice,
    subtotal,
    baseSubtotal,
    min,
    rawMax,
    max,
    clampPerUnit,
    clampFixed,
    quantityConstraintLabel,
    handleIncrease,
    handleDecrease,
    handleManualChange,
    qtyDisplay,
    qtyStep,
    unitLabel,
    stockNotice,
  } = model;
  const canDecrease =
    line.priceModel === 'per_unit'
      ? qtyDisplay > (min ?? 0)
      : qtyDisplay > Math.max(1, Math.ceil(min ?? 1));
  const canIncrease = max === undefined || qtyDisplay < max;
  return (
    <Stack
      direction="row"
      spacing={0}
      gap={0.75}
      sx={{
        p: { xs: 0.6, sm: 1 },
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: { xs: 1.35, sm: 1.75 },
        bgcolor: 'background.paper',
        boxShadow: {
          xs: 'none',
          sm: 'none',
        },
      }}
    >
      <Box
        component="img"
        src={line.mediaThumbId ? `/api/media/${line.mediaThumbId}` : FALLBACK_IMAGE}
        alt={line.title}
        sx={{
          width: { xs: 72, sm: 74 },
          height: { xs: 72, sm: 74 },
          borderRadius: { xs: 1.15, sm: 1.5 },
          objectFit: 'contain',
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.default',
          flexShrink: 0,
        }}
      />
      <Stack flex={1} flexWrap="wrap" minWidth={0} gap={0.6}>
        <Stack direction="row" flexWrap="nowrap" gap={{ xs: 0.75, sm: 1.1 }}>
          <Stack gap={0.35} flex={1} minWidth={0}>
            <Typography
              variant="subtitle2"
              fontWeight={850}
              sx={{
                lineHeight: 1.45,
                display: '-webkit-box',
                WebkitLineClamp: { xs: 2, sm: 3 },
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              {line.title}
            </Typography>
            <Stack direction="row" gap={0.5} flexWrap="wrap">
              {(line.attributesSummary ?? '').replace(/\| weightGrams: [0-9]+/g, '').trim() ? (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{
                    lineHeight: 1.8,
                    px: 0.6,
                    py: 0.2,
                    borderRadius: 1,
                    bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.78)',
                    width: 'fit-content',
                    maxWidth: '100%',
                    overflowWrap: 'anywhere',
                    fontSize: { xs: '0.72rem', sm: '0.78rem' },
                    display: '-webkit-box',
                    WebkitLineClamp: { xs: 1, sm: 2 },
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {(line.attributesSummary ?? '').replace(/\| weightGrams: [0-9]+/g, '')}
                </Typography>
              ) : null}
              {line.priceModel === 'per_unit' ? (
                <Chip
                  label="فروش وزنی"
                  size="small"
                  variant="outlined"
                  sx={{ borderRadius: 1.1, height: 24, fontWeight: 700 }}
                />
              ) : null}
            </Stack>
          </Stack>

          <Stack
            gap={0.25}
            alignItems="flex-end"
            sx={{ minWidth: { xs: 86, sm: 124 }, flexShrink: 0 }}
          >
            {line.variantOfferAmount ? (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ textDecoration: 'line-through' }}
              >
                {formatToman(baseSubtotal)}
              </Typography>
            ) : null}
            <Typography
              variant="subtitle2"
              fontWeight={950}
              sx={{ fontSize: { xs: '0.82rem', sm: '0.875rem' }, whiteSpace: 'nowrap' }}
            >
              {formatToman(subtotal)}
            </Typography>
          </Stack>
        </Stack>

        <Stack
          direction={{ xs: 'row', md: 'row' }}
          flexWrap="wrap"
          justifyContent="space-between"
          alignItems="center"
          gap={{ xs: 0.65, sm: 1 }}
          sx={{ width: '100%' }}
        >
          <Stack gap={0.35}>
            <Stack
              direction="row"
              alignItems="center"
              flexWrap="wrap"
              sx={{
                width: 'fit-content',
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: 1.35,
                bgcolor: 'background.default',
                overflow: 'hidden',
              }}
            >
              <IconButton
                size="small"
                aria-label="کاهش"
                onClick={handleDecrease}
                disabled={!canDecrease}
                sx={{
                  fontSize: '1.1rem',
                  borderRadius: 0,
                  width: { xs: 44, sm: 34 },
                  height: { xs: 44, sm: 34 },
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
                  <path fill="currentColor" d="M19 12.998H5v-2h14z"></path>
                </svg>
              </IconButton>
              <InputBase
                value={qtyDisplay}
                type="number"
                slotProps={{
                  input: {
                    min:
                      line.priceModel === 'per_unit'
                        ? (min ?? undefined)
                        : Math.max(1, Math.ceil(min ?? 1)),
                    max:
                      max === undefined
                        ? undefined
                        : line.priceModel === 'per_unit'
                          ? max
                          : Math.floor(max),
                    step: qtyStep,
                    inputMode: 'decimal',
                    dir: 'ltr',
                    style: {
                      textAlign: 'center',
                    },
                  },
                }}
                onChange={(event) => handleManualChange(event.target.value)}
                sx={{
                  p: 0,
                  minWidth: { xs: 40, sm: 46 },
                  width: { xs: 54, sm: 56 },
                  height: { xs: 44, sm: 34 },
                  textAlign: 'center',

                  '& input[type=number]': {
                    MozAppearance: 'textfield',
                  },
                  '& input[type=number]::-webkit-outer-spin-button': {
                    WebkitAppearance: 'none',
                    margin: 0,
                  },
                  '& input[type=number]::-webkit-inner-spin-button': {
                    WebkitAppearance: 'none',
                    margin: 0,
                  },
                }}
              />
              {!!unitLabel && <InputAdornment position="end">{unitLabel}</InputAdornment>}

              <IconButton
                size="small"
                aria-label="افزایش"
                onClick={handleIncrease}
                disabled={!canIncrease}
                sx={{
                  fontSize: '1.1rem',
                  borderRadius: 0,
                  width: { xs: 44, sm: 34 },
                  height: { xs: 44, sm: 34 },
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M18 12.998h-5v5a1 1 0 0 1-2 0v-5H6a1 1 0 0 1 0-2h5v-5a1 1 0 0 1 2 0v5h5a1 1 0 0 1 0 2"
                  ></path>
                </svg>
              </IconButton>
            </Stack>
            {quantityConstraintLabel ? (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mt: 0.25, display: { xs: 'none', sm: 'block' } }}
              >
                {quantityConstraintLabel}
              </Typography>
            ) : null}
            {stockNotice ? (
              <CartStockNotice severity={stockNotice.severity} text={stockNotice.text} />
            ) : null}
          </Stack>

          <Stack
            direction="row"
            alignItems="center"
            justifyContent={{ xs: 'space-between', sm: 'flex-start' }}
            gap={0.5}
            flexWrap="wrap"
            sx={{ ml: { xs: -0.5, sm: 0 } }}
          >
            {mode === 'cart' ? (
              <Typography
                component="button"
                type="button"
                onClick={() => saveForLater(line.variantId)}
                sx={{
                  border: 0,
                  bgcolor: 'transparent',
                  color: 'primary.main',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  px: 0.5,
                  py: 0.35,
                  textAlign: 'right',
                }}
              >
                ذخیره برای بعد
              </Typography>
            ) : (
              <Typography
                component="button"
                type="button"
                onClick={() => moveSavedToCart(line.variantId)}
                sx={{
                  border: 0,
                  bgcolor: 'transparent',
                  color: 'primary.main',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  px: 0.5,
                  py: 0.35,
                  textAlign: 'right',
                }}
              >
                بازگردانی به سبد
              </Typography>
            )}
            <IconButton
              aria-label="حذف"
              onClick={() =>
                mode === 'cart' ? removeLine(line.variantId) : removeSavedLine(line.variantId)
              }
              sx={{ fontSize: '1.2rem' }}
              color="error"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12z"
                ></path>
              </svg>
            </IconButton>
          </Stack>
        </Stack>
      </Stack>
    </Stack>
  );
}
