import localFont from 'next/font/local';

export const defaultFont = localFont({
  variable: '--font-default',
  display: 'swap',
  src: [{ path: '../../public/fonts/Peyda-Regular.woff2', weight: '400 900', style: 'normal' }],
  preload: true,
  fallback: ['tahoma', 'helvetica', 'arial', 'sans-serif'],
});
