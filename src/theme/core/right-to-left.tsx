'use client';

import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import rtlPlugin from 'stylis-plugin-rtl';

type RTLProps = {
  children: React.ReactNode;
};

// Single emotion cache for the whole app. It must be created by
// AppRouterCacheProvider (not a bare createCache/CacheProvider): the provider
// hooks useServerInsertedHTML so every style rendered during streaming SSR is
// flushed into the HTML. With a bare cache, component styles only exist after
// client hydration — the page lays out unstyled and then snaps into place,
// which is what pushed field CLS to ~1.0 sitewide.
const stylisPlugins = [rtlPlugin];

export function RTL({ children }: RTLProps) {
  return (
    <AppRouterCacheProvider
      options={{ key: 'rtl', enableCssLayer: true, speedy: true, prepend: true, stylisPlugins }}
    >
      {children}
    </AppRouterCacheProvider>
  );
}
