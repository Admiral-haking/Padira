import { ColorSystemOptions } from '@mui/material';

/**
 * پالت «سفید خالص» — بازطراحی ۱۴۰۴/۰۶.
 *
 * جهت‌گیری: صفحه کاملاً سفید است و جداسازی بخش‌ها با «خط مو» (hairline) انجام
 * می‌شود، نه با سایه و نه با پس‌زمینه رنگی. پالت قبلی یک بژ گرم (#FAF7F2) زیر
 * کارت‌های سفید می‌گذاشت که کل صفحه را دو تُنه می‌کرد؛ اینجا صفحه و کارت هر دو
 * سفیدند و مرز کارت است که آن را از زمینه جدا می‌کند.
 *
 * رنگ تنها جایی می‌آید که معنا دارد: CTA، درصد تخفیف، و سیگنال‌های وضعیت.
 * هیچ سطح بزرگی رنگی نیست.
 *
 * کنتراست: text.primary روی سفید ۱۸.۲:۱ و text.secondary روی سفید ۴.۶:۱ — هر دو
 * بالاتر از حد WCAG 2.2 AA.
 */

/** خط مو — مرز پیش‌فرض کارت‌ها و بخش‌ها. */
export const HAIRLINE = '#EDEDED';

/** خط مو‌ی نرم‌تر، برای جداکننده‌های داخل یک کارت. */
export const HAIRLINE_SOFT = '#F3F3F3';

/** مرز پررنگ‌تر، برای حالت انتخاب‌شده و ورودی‌های فرم. */
export const HAIRLINE_STRONG = '#DDDDDD';

/** تنها سطح غیرسفید: پرکنندهٔ خنثی برای فیلدها، اسکلتون‌ها و کاشی‌های دسته‌بندی. */
export const SURFACE_MUTED = '#F5F5F7';

export const light: ColorSystemOptions = {
  palette: {
    mode: 'light',
    // مشکی خنثی، نه گرم. روی سفید می‌نشیند و همان چیزی است که دکمه‌های
    // «ثانویه»، متن‌ها و آیکون‌های هدر از آن رنگ می‌گیرند.
    primary: {
      main: '#101010',
      light: '#2E2E2E',
      dark: '#000000',
      contrastText: '#FFFFFF',
    },
    // اکسنت قرمز فروشگاه؛ برای CTA، بج تخفیف و لبهٔ فوکوس.
    secondary: {
      main: '#A52A2A',
      light: '#B83232',
      dark: '#8F1D1D',
      contrastText: '#FFFFFF',
    },
    info: {
      main: '#0F6FDE',
      contrastText: '#FFFFFF',
    },
    warning: {
      main: '#B26A00',
      contrastText: '#FFFFFF',
    },
    // سبز معنایی فقط برای وضعیت‌های مثبت مثل پرداخت موفق، موجودی و تأیید.
    // این رنگ از اکسنت قرمز برند مستقل است.
    success: {
      main: '#15803D',
      light: '#22A95F',
      dark: '#0F6634',
      contrastText: '#FFFFFF',
    },
    error: {
      main: '#D92D20',
      contrastText: '#FFFFFF',
    },
    grey: {
      50: '#FBFBFB',
      100: SURFACE_MUTED,
      200: HAIRLINE_SOFT,
      300: HAIRLINE,
      400: HAIRLINE_STRONG,
      500: '#B4B4B4',
      600: '#80858C',
      700: '#535353',
      800: '#2E2E2E',
      900: '#101010',
    },
    text: {
      primary: '#101010',
      secondary: '#6D6E71',
      disabled: '#A0A4AA',
    },
    // هر دو سفید — عمداً. جداسازی کار مرز است، نه اختلاف تُن.
    background: {
      default: '#FFFFFF',
      paper: '#FFFFFF',
    },
    divider: HAIRLINE,
    action: {
      hover: 'rgba(16, 16, 16, 0.04)',
      selected: 'rgba(16, 16, 16, 0.06)',
      disabled: '#A0A4AA',
      disabledBackground: SURFACE_MUTED,
      focus: 'rgba(238, 95, 21, 0.12)',
    },
  },
};
