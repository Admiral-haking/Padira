import type { CSSProperties } from 'react';

/**
 * Shared price/label typography variants, registered on the MUI theme so prices
 * render consistently across product cards and the product detail page instead of
 * scattered magic font sizes. Colours stay theme-driven (set via `color` at the
 * call site or inherited), so these play nicely with light/dark schemes.
 */
export const priceTypographyVariants = {
  /**
   * Compact final price, e.g. on product cards.
   *
   * Prices are the number a shopper scans for, so they are deliberately heavier
   * and tighter than surrounding text. `fontVariantNumeric: tabular-nums` keeps
   * Persian digits on a fixed advance width, so a column of prices in a grid
   * lines up on the thousands separators instead of shimmering by a pixel or two.
   */
  price: {
    fontSize: 17,
    fontWeight: 900,
    lineHeight: 1.2,
    letterSpacing: 0,
    fontVariantNumeric: 'tabular-nums',
  },
  /** Prominent final price, e.g. the product detail price. */
  priceLarge: {
    fontSize: 30,
    fontWeight: 900,
    lineHeight: 1.25,
    letterSpacing: 0,
    fontVariantNumeric: 'tabular-nums',
  },
  /**
   * Struck-through original price shown next to a discounted price.
   *
   * Sits at `text.secondary` (not `text.disabled`) at the call sites: it is how a
   * shopper judges the size of the discount, so it carries meaning and has to
   * clear AA rather than fade into the card.
   */
  priceStrike: {
    fontSize: 12,
    fontWeight: 500,
    lineHeight: 1.3,
    textDecoration: 'line-through',
    fontVariantNumeric: 'tabular-nums',
  },
  /** Small muted caption above/near a price (e.g. "قیمت محصول"). */
  priceLabel: {
    fontSize: 12,
    fontWeight: 500,
    lineHeight: 1.4,
  },
} satisfies Record<string, CSSProperties>;

export type PriceTypographyVariant = keyof typeof priceTypographyVariants;

declare module '@mui/material/styles' {
  interface TypographyVariants {
    price: CSSProperties;
    priceLarge: CSSProperties;
    priceStrike: CSSProperties;
    priceLabel: CSSProperties;
  }
  interface TypographyVariantsOptions {
    price?: CSSProperties;
    priceLarge?: CSSProperties;
    priceStrike?: CSSProperties;
    priceLabel?: CSSProperties;
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    price: true;
    priceLarge: true;
    priceStrike: true;
    priceLabel: true;
  }
}
