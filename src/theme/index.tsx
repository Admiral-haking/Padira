'use client';
import { RTL } from './core/right-to-left';
import { CssBaseline, InitColorSchemeScript, ThemeProvider } from '@mui/material';
import useCreateTheme from './theme';

export { defaultFont } from './theme';

/**
 * سایت فقط طرح روشن دارد؛ نگاه کنید به `theme/schema/index.ts`.
 *
 * `defaultMode` عمداً پارامتر نیست: قبلاً بود و مقدار پیش‌فرضش `dark`، و چون
 * `getMode()` هم وقتی چیزی در localStorage نبود `dark` برمی‌گرداند، اولین بازدید
 * هر کاربر تیره رندر می‌شد. حالا تنها یک طرح ثبت شده و جایی برای انتخاب نیست.
 */
export default function AppTheme({ children }: ChildrenProps) {
  const theme = useCreateTheme('light');

  return (
    <RTL>
      <ThemeProvider theme={theme} defaultMode="light">
        <InitColorSchemeScript defaultMode="light" attribute="class" />
        <CssBaseline enableColorScheme />
        {children}
      </ThemeProvider>
    </RTL>
  );
}
