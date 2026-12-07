import type { NextConfig } from 'next';
import path from 'node:path';

const isProduction = process.env.NODE_ENV === 'production';
const requestedBuildCpus = Number(process.env.NEXT_BUILD_CPUS);
// This application shares the build host with MongoDB and the storefront
// services. Using all detected CPUs makes Next's trace/static-finalization
// phase race on this repository under normal production builds. Keep the safe
// single-worker default; deployments may opt into a measured value explicitly.
const buildCpus =
  Number.isFinite(requestedBuildCpus) && requestedBuildCpus > 0
    ? Math.floor(requestedBuildCpus)
    : 1;

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: [
      'accelerometer=()',
      'camera=()',
      'geolocation=()',
      'gyroscope=()',
      'magnetometer=()',
      'microphone=()',
      'payment=()',
      'usb=()',
    ].join(', '),
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.goftino.com https://cdn.goftino.com",
      "style-src 'self' 'unsafe-inline' https://www.goftino.com https://cdn.goftino.com",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://www.goftino.com https://cdn.goftino.com",
      "connect-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://*.google-analytics.com https://www.goftino.com https://cdn.goftino.com wss://*.goftino.com",
      "frame-src 'self' https://www.goftino.com https://www.youtube.com https://www.youtube-nocookie.com https://www.aparat.com",
      "media-src 'self' blob: https:",
      "form-action 'self'",
      'upgrade-insecure-requests',
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || '.next',
  outputFileTracingRoot: __dirname,
  // Keep browser RSC/Server Action payloads from one deployment separate from
  // the next one. Without this, a cached admin page can call an old action or
  // request a chunk removed by the new build, making every control appear dead.
  deploymentId:
    process.env.NEXT_DEPLOYMENT_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GIT_COMMIT_SHA ||
    'local-development',
  turbopack: {
    root: path.resolve(__dirname),
  },
  typescript: {
    // Production deploys run a separate repository-wide typecheck before the
    // atomic swap. This opt-in is only for the constrained deploy host; local
    // builds remain strict by default.
    ignoreBuildErrors: process.env.NEXT_IGNORE_BUILD_ERRORS === 'true',
  },
  webpack(config) {
    // Tiptap's ESM wrapper re-exports ProseMirror history, while webpack's
    // package-export resolver can otherwise treat it as a CJS namespace during
    // a clean production install and report that `history` is missing.
    config.resolve.alias = {
      ...(config.resolve.alias ?? {}),
      '@tiptap/pm/history': path.resolve(
        __dirname,
        'node_modules/prosemirror-history/dist/index.js',
      ),
    };
    return config;
  },

  // Enable compression (built-in)
  compress: true,

  // Image optimization (sharp is installed)
  images: {
    localPatterns: [
      { pathname: '/api/media/**' },
      { pathname: '/section-titles/**' },
      { pathname: '/posters/**' },
      { pathname: '/generated-store-assets/**' },
      { pathname: '/payment-logos/**' },
    ],
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    // 512 and 640 added: a product card cell is ~300-320px CSS, which on a 2x
    // phone needs ~600-640 real pixels. The old ladder topped out at 384 for
    // `imageSizes`, so Next handed a retina card a 384px file and the browser
    // upscaled it — the single biggest cause of soft product photos.
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384, 512, 640],
    // Next 15 only honours `quality` values listed here. Media already arrives
    // as WebP from /api/media, so Next re-encoding it at the default 75 was a
    // second lossy pass on an already-lossy image.
    qualities: [75, 90],
    minimumCacheTTL: 604800, // 7 days
    dangerouslyAllowSVG: false,
    contentDispositionType: 'attachment',
  },

  // Production optimizations
  productionBrowserSourceMaps: false,

  // Enable React strict mode
  reactStrictMode: true,

  // HTTP security and caching headers
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/api/media/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // Production only. A build stamps a content hash into every `_next/static`
      // path, so pinning those for a year is correct there — but `next dev`
      // serves chunks at STABLE unhashed paths (`/_next/static/chunks/app/
      // admin/catalog/products/page.js`). With `immutable` on those, the browser
      // pins whatever it fetched first and never revalidates, so local edits
      // simply never appear: the dev server recompiles, serves the new bytes on
      // request, and the browser keeps running last week's chunk. Next's own
      // dev server sends `no-store` here for exactly this reason; this rule was
      // overriding it.
      ...(isProduction
        ? [
            {
              source: '/_next/static/:path*',
              headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
          ]
        : []),
      {
        source: '/_next/image',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' },
        ],
      },
    ];
  },

  // Experimental features
  experimental: {
    // Keep production builds deterministic and memory-safe by default.
    // Deployments may opt into a measured value with NEXT_BUILD_CPUS.
    cpus: buildCpus,
    webpackMemoryOptimizations: true,
    // Only barrel-style packages are safe here. Emotion's runtime relies on
    // module singletons/context, so optimizing its imports produces an undefined
    // module factory ("options.factory" / RSC <Lazy>) that breaks EVERY page
    // (they all reach Emotion through the MUI ThemeProvider). MUI's own packages
    // stay — Next optimizes them safely (and does so by default).
    optimizePackageImports: ['@mui/material', '@mui/icons-material'],
  },
};

export default nextConfig;
