'use client';

import { createTheme, SupportedColorScheme } from '@mui/material';
import colorSchemes from './schema';
import { HAIRLINE, HAIRLINE_STRONG, SURFACE_MUTED } from './schema/light';
import localFont from 'next/font/local';
import { priceTypographyVariants } from './typography-variants';
import { designTokens } from './design-system';

/** دستهٔ اسکرول‌بار — خاکستری خنثی، هم‌خانوادهٔ متن ثانویه. */
const SCROLLBAR_THUMB = '#C9CBCF';

export const defaultFont = localFont({
  variable: '--font-default',
  display: 'swap',
  src: [{ path: '../../public/fonts/Peyda-Regular.woff2', weight: '400 900', style: 'normal' }],
  preload: true,
  fallback: ['tahoma', 'helvetica', 'arial', 'sans-serif'],
});

const useCreateTheme = (defaultColorScheme?: SupportedColorScheme | undefined) =>
  createTheme({
    cssVariables: {
      colorSchemeSelector: 'class',
    },
    direction: designTokens.direction,
    breakpoints: {
      values: designTokens.breakpoints,
    },
    colorSchemes,
    defaultColorScheme,
    shape: {
      borderRadius: 8,
    },
    typography: {
      fontFamily: defaultFont.style.fontFamily,
      fontSize: 14,
      body1: { fontSize: 15, lineHeight: 1.8 },
      body2: { fontSize: 13.5, lineHeight: 1.75 },
      h1: { fontWeight: 900, lineHeight: 1.45, letterSpacing: 0 },
      h2: { fontWeight: 850, lineHeight: 1.5, letterSpacing: 0 },
      h3: { fontWeight: 800, lineHeight: 1.55, letterSpacing: 0 },
      ...priceTypographyVariants,
    },
    components: {
      // stylis-plugin-rtl does not flip MUI's own slot styles (they are emitted
      // inside `@layer mui` via enableCssLayer), so the library's physical icon
      // margins land on the wrong side in RTL and icons end up glued to their
      // labels. Restate those asymmetric margins as logical inline margins,
      // which are direction-aware and need no flipping.
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 8,
            fontWeight: 700,
            minHeight: 44,
            paddingInline: 16,
            // فارسی حروف بزرگ ندارد و `textTransform` پیش‌فرض MUI فقط روی
            // برچسب‌های لاتینِ گاه‌به‌گاه اثر می‌گذارد و ناهمگون‌شان می‌کند.
            textTransform: 'none',
          },
          outlined: {
            borderColor: HAIRLINE_STRONG,
          },
          sizeLarge: {
            minHeight: 48,
            paddingInline: 20,
            fontSize: 15,
          },
          startIcon: {
            marginLeft: 0,
            marginRight: 0,
            marginInlineEnd: 8,
            marginInlineStart: -4,
          },
          endIcon: {
            marginLeft: 0,
            marginRight: 0,
            marginInlineStart: 8,
            marginInlineEnd: -4,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          // قرص‌شکل — همان چیزی که برای فیلترها و برچسب‌های دسته‌بندی می‌خواهیم.
          root: {
            borderRadius: 999,
          },
          outlined: {
            borderColor: HAIRLINE,
          },
          icon: {
            marginLeft: 0,
            marginRight: 0,
            marginInlineStart: 5,
            marginInlineEnd: -6,
          },
          deleteIcon: {
            marginLeft: 0,
            marginRight: 0,
            marginInlineEnd: 5,
            marginInlineStart: -6,
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            width: 44,
            height: 44,
            borderRadius: 10,
          },
          sizeSmall: {
            width: 36,
            height: 36,
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            minHeight: 44,
            minWidth: 72,
            paddingInline: 14,
            fontSize: 14,
            fontWeight: 700,
            textTransform: 'none',
          },
        },
      },
      MuiInputAdornment: {
        styleOverrides: {
          positionStart: { marginRight: 0, marginInlineEnd: 8 },
          positionEnd: { marginLeft: 0, marginInlineStart: 8 },
        },
      },
      MuiFormControlLabel: {
        styleOverrides: {
          root: {
            marginLeft: 0,
            marginRight: 0,
            marginInlineStart: -11,
            marginInlineEnd: 16,
          },
        },
      },
      MuiTypography: {
        defaultProps: {
          // Custom price/label variants are inline text, not headings.
          variantMapping: {
            price: 'span',
            priceLarge: 'p',
            priceStrike: 'span',
            priceLabel: 'span',
          },
        },
      },
      MuiCssBaseline: {
        styleOverrides: (theme) => ({
          body: {
            WebkitFontSmoothing: 'antialiased',
            MozOsxFontSmoothing: 'grayscale',
            margin: 0,
            padding: 0,
            scrollBehavior: 'smooth',
            overflowX: 'clip',
            color: 'var(--mui-palette-text-primary)',
            backgroundColor: 'var(--mui-palette-background-default)',
          },
          '::selection': {
            color: 'var(--mui-palette-text-primary)',
            backgroundColor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.2)',
          },
          '*, *::before, *::after': {
            boxSizing: 'border-box',
          },
          a: {
            color: 'var(--mui-palette-primary-main)',
            textDecoration: 'none',
            maxWidth: '100%',
          },
          // تک‌طرحه (فقط روشن) — پس شاخهٔ تیره‌ای برای رنگ اسکرول‌بار نمانده.
          '*': {
            boxSizing: 'border-box',
            scrollbarWidth: 'thin',
            scrollbarColor: `${SCROLLBAR_THUMB} ${SURFACE_MUTED}`,
          },
          '*::-webkit-scrollbar': { width: '6px' },
          '*::-webkit-scrollbar-track': { backgroundColor: SURFACE_MUTED },
          '*::-webkit-scrollbar-thumb': {
            backgroundColor: SCROLLBAR_THUMB,
            borderRadius: '6px',
            border: `2px solid ${theme.palette.background.default}`,
          },
          // Improve image rendering to prevent CLS
          'img, video': {
            maxWidth: '100%',
            height: 'auto',
          },
          iframe: {
            maxWidth: '100%',
          },
          // No overrides on the Goftino widget (`#goftino_w`) on purpose.
          //
          // The redesign pinned it to 64x64 (56x56 on mobile) with `!important`.
          // But `#goftino_w` is the widget's whole container — the launcher AND
          // the chat window that expands out of it — so the hard size clamp left
          // the opened conversation panel stuck at icon size.
          //
          // The block also repositioned it to clear the mobile bottom nav and the
          // purchase bar. That part solved a real overlap, so if the launcher now
          // collides with either on small screens, re-add ONLY the `bottom`
          // offsets and never the width/height.
          '.MuiContainer-root, .MuiGrid-root, .MuiStack-root, .MuiBox-root, .MuiPaper-root, .MuiCard-root, .MuiCardContent-root':
            {
              minWidth: 0,
            },
          '.MuiTypography-root': {
            minWidth: 0,
            maxWidth: '100%',
            overflowWrap: 'anywhere',
          },
          '.MuiButton-root': {
            maxWidth: '100%',
            lineHeight: 1.55,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            '& .MuiButton-startIcon, & .MuiButton-endIcon': {
              flexShrink: 0,
            },
          },
          '.MuiChip-root': {
            maxWidth: '100%',
          },
          '.MuiChip-label': {
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          },
          '.MuiInputBase-root, .MuiFormControl-root': {
            minWidth: 0,
            maxWidth: '100%',
          },
          // بدون `transform` — سطح‌ها تخت‌اند و موقع hover بالا نمی‌پرند. بالا
          // پریدن کارت‌ها با زبان «کادر سفید + خط مو» جور نیست و در یک شبکهٔ
          // چگال محصول، هر hover کل ردیف را بی‌قرار نشان می‌داد.
          '.MuiButton-root, .MuiIconButton-root, .MuiCard-root, .MuiPaper-root, a': {
            transition:
              'background-color 180ms ease, color 180ms ease, border-color 180ms ease, opacity 180ms ease',
          },
          ':focus-visible': {
            outline: '2px solid var(--mui-palette-secondary-main)',
            outlineOffset: '3px',
          },
          '@media (prefers-reduced-motion: reduce)': {
            body: {
              scrollBehavior: 'auto',
            },
            '*, *::before, *::after': {
              animationDuration: '1ms !important',
              animationIterationCount: '1 !important',
              scrollBehavior: 'auto !important',
              transitionDuration: '1ms !important',
            },
          },
        }),
      },
      MuiContainer: {
        defaultProps: {
          // Ensure containers don't cause layout shifts
          disableGutters: false,
        },
      },

      // ── زبان «کادر» ───────────────────────────────────────────────────────
      // صفحه و کارت هر دو سفیدند، پس آنچه کارت را می‌سازد مرز آن است نه سایه.
      // این چند override همان قرار را در کل سایت یکدست می‌کند، تا هر صفحه‌ای
      // مجبور نباشد `boxShadow: none` را دستی تکرار کند.
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
          outlined: {
            borderColor: HAIRLINE,
          },
        },
      },
      // All floating surfaces (selects, menus and autocomplete lists) share a
      // viewport-safe shell.  A long Persian label or a picker near the bottom
      // of a phone must scroll inside its own surface, never expand the page or
      // disappear below the viewport.
      MuiPopover: {
        defaultProps: {
          marginThreshold: 12,
        },
        styleOverrides: {
          paper: {
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'min(360px, calc(100dvh - 24px))',
            overflowX: 'hidden',
            overflowY: 'auto',
            border: `1px solid ${HAIRLINE}`,
            borderRadius: 12,
            boxShadow: '0 14px 36px rgba(20, 27, 38, 0.14)',
            backgroundImage: 'none',
          },
        },
      },
      MuiMenu: {
        defaultProps: {
          marginThreshold: 12,
        },
        styleOverrides: {
          paper: {
            maxWidth: 'calc(100vw - 24px)',
            maxHeight: 'min(360px, calc(100dvh - 24px))',
            overflowX: 'hidden',
            border: `1px solid ${HAIRLINE}`,
            borderRadius: 12,
            boxShadow: '0 14px 36px rgba(20, 27, 38, 0.14)',
          },
          list: {
            paddingBlock: 6,
          },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            minHeight: 42,
            whiteSpace: 'normal',
            overflowWrap: 'anywhere',
            lineHeight: 1.55,
          },
        },
      },
      MuiAutocomplete: {
        styleOverrides: {
          paper: {
            maxWidth: 'calc(100vw - 24px)',
            border: `1px solid ${HAIRLINE}`,
            borderRadius: 12,
            boxShadow: '0 14px 36px rgba(20, 27, 38, 0.14)',
          },
          listbox: {
            maxHeight: 'min(360px, calc(100dvh - 24px))',
            overflowX: 'hidden',
          },
        },
      },
      MuiCard: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            border: `1px solid ${HAIRLINE}`,
            boxShadow: 'none',
            backgroundImage: 'none',
          },
        },
      },
      MuiAppBar: {
        defaultProps: {
          elevation: 0,
          color: 'inherit',
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
            boxShadow: 'none',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            minHeight: 46,
            borderRadius: 10,
            backgroundColor: SURFACE_MUTED,
            '& .MuiOutlinedInput-notchedOutline': {
              borderColor: 'transparent',
            },
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: HAIRLINE_STRONG,
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderWidth: 1,
              borderColor: 'var(--mui-palette-secondary-main)',
            },
            '&.MuiInputBase-multiline': {
              minHeight: 0,
            },
          },
        },
      },
      MuiAccordionSummary: {
        styleOverrides: {
          root: {
            minHeight: 52,
            paddingInline: 20,
          },
          content: {
            marginBlock: 14,
          },
        },
      },
      MuiDivider: {
        styleOverrides: {
          root: {
            borderColor: HAIRLINE,
          },
        },
      },
    },
  });

export default useCreateTheme;
