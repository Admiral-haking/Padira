import { ColorSystemOptions } from '@mui/material';
import { padiraBrandTokens } from '../padira-tokens';

/**
 * پالت گرم و خامه‌ای پادیرا — بازطراحی ۱۴۰۴/۰۶.
 *
 * جهت‌گیری: زمینهٔ وانیلی و کارت خامه‌ای با خط مو (hairline) از هم جدا می‌شوند.
 * رنگ‌های اسپرسو، گیلاسی، کره‌ای و پسته‌ای فقط جایی می‌آیند که معنا دارند:
 * CTA، تخفیف، وضعیت و راهنمای تعامل.
 *
 * رنگ تنها جایی می‌آید که معنا دارد: CTA، درصد تخفیف، و سیگنال‌های وضعیت.
 * هیچ سطح بزرگی رنگی نیست.
 *
 * کنتراست متن‌ها روی زمینهٔ وانیلی مطابق حد WCAG 2.2 AA نگه داشته می‌شود.
 */

/** خط مو — مرز پیش‌فرض کارت‌ها و بخش‌ها. */
export const HAIRLINE = padiraBrandTokens.semantic.border;

/** خط مو‌ی نرم‌تر، برای جداکننده‌های داخل یک کارت. */
export const HAIRLINE_SOFT = padiraBrandTokens.semantic.muted;

/** مرز پررنگ‌تر، برای حالت انتخاب‌شده و ورودی‌های فرم. */
export const HAIRLINE_STRONG = padiraBrandTokens.semantic.input;

/** تنها سطح غیرسفید: پرکنندهٔ خنثی برای فیلدها، اسکلتون‌ها و کاشی‌های دسته‌بندی. */
export const SURFACE_MUTED = padiraBrandTokens.semantic.muted;

export const light: ColorSystemOptions = {
  palette: {
    mode: 'light',
    // اسپرسو برای متن، CTA و آیکون‌های اصلی.
    primary: {
      main: padiraBrandTokens.semantic.primary,
      light: padiraBrandTokens.semantic.foreground,
      dark: padiraBrandTokens.semantic.foreground,
      contrastText: padiraBrandTokens.semantic['primary-foreground'],
    },
    // گیلاسی پادیرا؛ برای CTA، بج تخفیف و لبهٔ فوکوس.
    secondary: {
      main: padiraBrandTokens.semantic.accent,
      light: padiraBrandTokens.semantic.accent,
      dark: padiraBrandTokens.semantic.destructive,
      contrastText: padiraBrandTokens.semantic['accent-foreground'],
    },
    info: {
      main: '#0F6FDE',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: padiraBrandTokens.semantic.warning,
      contrastText: padiraBrandTokens.semantic['warning-foreground'],
    },
    // سبز معنایی فقط برای وضعیت‌های مثبت مثل پرداخت موفق، موجودی و تأیید.
    // این رنگ از اکسنت قرمز برند مستقل است.
    success: {
      main: padiraBrandTokens.semantic.success,
      light: padiraBrandTokens.semantic.success,
      dark: padiraBrandTokens.semantic.success,
      contrastText: padiraBrandTokens.semantic['success-foreground'],
    },
    error: {
      main: padiraBrandTokens.semantic.destructive,
      contrastText: padiraBrandTokens.semantic['destructive-foreground'],
    },
    grey: {
      50: padiraBrandTokens.semantic.card,
      100: SURFACE_MUTED,
      200: HAIRLINE_SOFT,
      300: HAIRLINE,
      400: HAIRLINE_STRONG,
      500: '#B4B4B4',
      600: '#80858C',
      700: '#535353',
      800: '#2E2E2E',
      900: padiraBrandTokens.semantic.foreground,
    },
    text: {
      primary: padiraBrandTokens.semantic.foreground,
      secondary: padiraBrandTokens.semantic['muted-foreground'],
      disabled: '#A0A4AA',
    },
    // وانیلی و خامه‌ای؛ جداسازی اصلی با مرز ظریف انجام می‌شود.
    background: {
      default: padiraBrandTokens.semantic.background,
      paper: padiraBrandTokens.semantic.card,
    },
    divider: padiraBrandTokens.semantic.border,
    action: {
      hover: 'rgba(16, 16, 16, 0.04)',
      selected: 'rgba(16, 16, 16, 0.06)',
      disabled: '#A0A4AA',
      disabledBackground: SURFACE_MUTED,
      focus: 'rgba(169, 54, 67, 0.16)',
    },
  },
};
