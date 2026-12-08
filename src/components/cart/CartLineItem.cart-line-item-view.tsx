'use client';
import { Box, Stack, Typography } from '@mui/material';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FALLBACK_IMAGE, formatToman } from './CartLineItem';

import type { useCartLineItemController } from './CartLineItem.cart-line-item-controller';
import { CartStockNotice } from './CartStockNotice';

type Model = ReturnType<typeof useCartLineItemController>;

export function renderCartLineItem(model: Model) {
  const {
    line,
    mode,
    removeLine,
    saveForLater,
    moveSavedToCart,
    removeSavedLine,
    subtotal,
    baseSubtotal,
    min,
    max,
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
                <Badge variant="outline" className="h-6 rounded-lg font-bold">
                  فروش وزنی
                </Badge>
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
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="کاهش"
                onClick={handleDecrease}
                disabled={!canDecrease}
                className="h-11 w-11 rounded-none text-base sm:h-[34px] sm:w-[34px]"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
                  <path fill="currentColor" d="M19 12.998H5v-2h14z"></path>
                </svg>
              </Button>
              <Input
                value={qtyDisplay}
                type="number"
                min={
                  line.priceModel === 'per_unit'
                    ? (min ?? undefined)
                    : Math.max(1, Math.ceil(min ?? 1))
                }
                max={
                  max === undefined
                    ? undefined
                    : line.priceModel === 'per_unit'
                      ? max
                      : Math.floor(max)
                }
                step={qtyStep}
                inputMode="decimal"
                dir="ltr"
                onChange={(event) => handleManualChange(event.target.value)}
                className="h-11 min-w-10 w-[54px] rounded-none border-x-0 border-y-0 border-input bg-transparent p-0 text-center shadow-none sm:h-[34px] sm:w-14 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              />
              {!!unitLabel ? (
                <span className="px-1 text-xs text-muted-foreground">{unitLabel}</span>
              ) : null}

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="افزایش"
                onClick={handleIncrease}
                disabled={!canIncrease}
                className="h-11 w-11 rounded-none text-base sm:h-[34px] sm:w-[34px]"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={18} height={18} viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M18 12.998h-5v5a1 1 0 0 1-2 0v-5H6a1 1 0 0 1 0-2h5v-5a1 1 0 0 1 2 0v5h5a1 1 0 0 1 0 2"
                  ></path>
                </svg>
              </Button>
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
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => saveForLater(line.variantId)}
                className="h-auto px-1 py-1 text-xs font-bold"
              >
                ذخیره برای بعد
              </Button>
            ) : (
              <Button
                type="button"
                variant="link"
                size="sm"
                onClick={() => moveSavedToCart(line.variantId)}
                className="h-auto px-1 py-1 text-xs font-bold"
              >
                بازگردانی به سبد
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="حذف"
              onClick={() =>
                mode === 'cart' ? removeLine(line.variantId) : removeSavedLine(line.variantId)
              }
              className="h-10 w-10 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width={24} height={24} viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M19 6.41L17.59 5L12 10.59L6.41 5L5 6.41L10.59 12L5 17.59L6.41 19L12 13.41L17.59 19L19 17.59L13.41 12z"
                ></path>
              </svg>
            </Button>
          </Stack>
        </Stack>
      </Stack>
    </Stack>
  );
}
