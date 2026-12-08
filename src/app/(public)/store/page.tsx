import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';

import { Box, Button, Container, Grid, Stack, Typography } from '@mui/material';

import { loadRootCategories } from '@/views/store/data';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import SearchBox from '@/components/search';
import ProductCard from '@/components/product';
import RecentlyViewed from '@/components/product/recently-viewed';
import { loadNewest } from '@/views/home/components/loaders';
import StoreCategoryCircles from '@/views/store/components/StoreCategoryCircles';
import StoreGsapAnimations from '@/views/store/components/store-gsap-animations';
import { storeCardPadding, storeCardSx } from '@/views/store/store-tokens';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';

// Rendered per-request: this page reads category data from MongoDB at render
// time, which fails during static prerender at build (the recent ISR change to
// the public layout otherwise opts it into static export). force-dynamic keeps
// it dynamic — its prior, known-good behavior — so the build never prerenders it.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({
    slug: '/store',
    defaults: { canonical: '/store' },
  });
  return metadata;
}

type StoreCategory = Awaited<ReturnType<typeof loadRootCategories>>[number];
type StoreProduct = Awaited<ReturnType<typeof loadNewest>>[number];

/** Section shell with the accent bar, matching the product page's section cards. */
function StoreSection({
  title,
  titleImageSrc,
  action,
  children,
}: {
  title: string;
  titleImageSrc?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Box component="section" sx={{ ...storeCardSx, p: storeCardPadding }}>
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ mb: { xs: 1.75, md: 2.25 } }}
      >
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0 }}>
          <Box
            aria-hidden
            sx={{ width: 3, height: 20, borderRadius: 1, flexShrink: 0, bgcolor: 'secondary.main' }}
          />
          {titleImageSrc ? (
            <Box component="h2" sx={{ m: 0, lineHeight: 0 }}>
              <Box
                component={Image}
                src={titleImageSrc}
                alt={title}
                width={600}
                height={260}
                sx={{
                  width: { xs: 'min(50vw, 210px)', md: 250 },
                  height: { xs: 48, md: 60 },
                  objectFit: 'contain',
                  objectPosition: 'right center',
                }}
              />
            </Box>
          ) : (
            <Typography component="h2" sx={{ fontSize: { xs: 16, md: 18 }, fontWeight: 800 }}>
              {title}
            </Typography>
          )}
        </Stack>
        {action}
      </Stack>
      {children}
    </Box>
  );
}

/**
 * Compact landing header — title, one line of copy, and the search box.
 *
 * Replaces a 390–420px collage banner with rotated stickers. Digikala opens a
 * storefront with navigation, not decoration: the banner pushed the category row
 * and every product below the fold on mobile.
 */
function StoreIntro() {
  return (
    <Stack spacing={{ xs: 1.5, md: 2 }} sx={{ ...storeCardSx, p: storeCardPadding }}>
      <Box>
        <Typography component="h1" sx={{ fontSize: { xs: 19, md: 23 }, fontWeight: 800 }}>
          {PADIRA_DEMO_COPY.store.title}
        </Typography>
        <Typography sx={{ fontSize: { xs: 13, md: 13.5 }, color: 'text.secondary', mt: 0.5 }}>
          {PADIRA_DEMO_COPY.store.description}
        </Typography>
      </Box>
      <Box sx={{ maxWidth: { md: 620 } }}>
        <SearchBox
          onSearchUrl="/search"
          alwaysShowSearch
          suggest
          placeholder={PADIRA_DEMO_COPY.store.searchPlaceholder}
          boxSx={{ maxWidth: 'none', width: '100%' }}
        />
      </Box>
    </Stack>
  );
}

function NewestProducts({
  products,
  categories,
}: {
  products: StoreProduct[];
  categories: StoreCategory[];
}) {
  if (products.length === 0) return null;
  return (
    <StoreSection
      title={PADIRA_DEMO_COPY.sections.newest}
      titleImageSrc="/section-titles/padira-newest.svg"
      action={
        categories[0] ? (
          <Button
            component={Link}
            href={`/store/${categories[0].path}`}
            size="small"
            color="secondary"
            sx={{ fontWeight: 700, fontSize: 12.5, flexShrink: 0 }}
          >
            مشاهده همه
          </Button>
        ) : null
      }
    >
      <Grid container spacing={{ xs: 1.25, sm: 1.5, md: 2 }} alignItems="stretch">
        {products.map((product, index) => (
          <Grid key={product.id} size={{ xs: 6, sm: 4, md: 3 }}>
            <Box data-store-animate="product-card" sx={{ height: '100%' }}>
              <ProductCard {...product} priorityImage={index < 2} />
            </Box>
          </Grid>
        ))}
      </Grid>
    </StoreSection>
  );
}

export default async function Page() {
  const [categories, newestProducts] = await Promise.all([
    loadRootCategories(),
    loadNewest().catch(() => []),
  ]);
  const visibleProducts = newestProducts.slice(0, 8);

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 }, px: { xs: 1.5, sm: 2 } }}>
      <StoreGsapAnimations />
      <Stack spacing={{ xs: 1.5, md: 2 }}>
        <StoreIntro />

        {categories.length > 0 ? (
          <StoreSection title={PADIRA_DEMO_COPY.sections.categories}>
            <StoreCategoryCircles items={categories} ariaLabel="دسته‌بندی‌های فروشگاه" home />
          </StoreSection>
        ) : null}

        <NewestProducts products={visibleProducts} categories={categories} />

        <RecentlyViewed />

        {categories.length === 0 && (
          <Stack
            alignItems="center"
            gap={1.5}
            sx={{ ...storeCardSx, py: 6, px: 2, textAlign: 'center' }}
          >
            <Typography sx={{ fontSize: 16, fontWeight: 800 }}>
              هنوز دسته‌بندی‌ای در فروشگاه فعال نشده است.
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              برای مشاهده محصولات ابتدا از بخش مدیریت دسته‌بندی ایجاد کنید.
            </Typography>
          </Stack>
        )}
      </Stack>
    </Container>
  );
}
