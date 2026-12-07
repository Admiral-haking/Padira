'use client';

import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { Box, Button, Divider, IconButton, Popover, Stack, Typography } from '@mui/material';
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
 * The button previously only navigated to /cart, so checking what was in the
 * basket meant leaving the page you were shopping on. Phones still navigate —
 * a popover on a 375px screen is smaller than the page it summarises.
 */
export default function CartPreview({ anchorEl, onClose, lines, onRemove }: CartPreviewProps) {
  const total = lines.reduce((sum, line) => sum + lineSubtotal(line), 0);
  const visible = lines.slice(0, PREVIEW_LIMIT);
  const hiddenCount = lines.length - visible.length;

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      transformOrigin={{ vertical: 'top', horizontal: 'left' }}
      slotProps={{
        paper: {
          sx: {
            width: 360,
            maxWidth: 'calc(100vw - 24px)',
            borderRadius: 1,
            mt: 1,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: 'none',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <Stack sx={{ p: 1.75 }} spacing={1.25}>
        <Typography component="h2" sx={{ fontSize: 14, fontWeight: 800 }}>
          سبد خرید
        </Typography>

        {lines.length === 0 ? (
          <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1.5 }}>
            سبد خرید شما خالی است.
          </Typography>
        ) : (
          <>
            <Stack divider={<Divider flexItem />} spacing={1}>
              {visible.map((line) => (
                <Stack
                  key={line.variantId}
                  direction="row"
                  alignItems="flex-start"
                  gap={1}
                  sx={{ pt: 1, '&:first-of-type': { pt: 0 } }}
                >
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography
                      component={Link}
                      href={`/product/${line.productSlug}`}
                      onClick={onClose}
                      sx={{
                        display: 'block',
                        fontSize: 12.5,
                        fontWeight: 600,
                        color: 'text.primary',
                        textDecoration: 'none',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        '&:hover': { color: 'secondary.main' },
                      }}
                    >
                      {line.title}
                    </Typography>
                    <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mt: 0.25 }}>
                      {`${FORMATTER.format(lineQuantity(line))} × ${FORMATTER.format(Math.max(0, lineUnitPrice(line)))} تومان`}
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    aria-label={`حذف ${line.title} از سبد`}
                    onClick={() => onRemove(line.variantId)}
                    sx={{ color: 'text.disabled', '&:hover': { color: 'error.main' } }}
                  >
                    <DeleteOutlineRoundedIcon sx={{ fontSize: 18 }} />
                  </IconButton>
                </Stack>
              ))}
            </Stack>

            {hiddenCount > 0 ? (
              <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
                {`و ${FORMATTER.format(hiddenCount)} کالای دیگر`}
              </Typography>
            ) : null}

            <Divider />

            <Stack direction="row" alignItems="baseline" justifyContent="space-between">
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>جمع سبد</Typography>
              <Typography sx={{ fontSize: 15, fontWeight: 900 }}>
                {`${FORMATTER.format(Math.max(0, total))} تومان`}
              </Typography>
            </Stack>
          </>
        )}

        <Button
          component={Link}
          href="/cart"
          onClick={onClose}
          fullWidth
          variant="contained"
          color="secondary"
          sx={{ borderRadius: 1, fontWeight: 800, fontSize: 13.5, boxShadow: 'none' }}
        >
          {lines.length === 0 ? 'رفتن به فروشگاه' : 'مشاهده سبد و پرداخت'}
        </Button>
      </Stack>
    </Popover>
  );
}
