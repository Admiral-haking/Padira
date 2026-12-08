import type { Metadata } from 'next';

import { Box, Button, Container, Stack, Typography } from '@mui/material';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import Link from 'next/link';

import ProductCard from '@/components/product';
import SectionCard from '@/components/section-card';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import { surfaceCardPadding, surfaceCardSx } from '@/theme/surface-tokens';
import SectionLink from '@/views/home/components/section-link';
import { loadDiscount } from '@/views/home/components/loaders';

// Same reason as `/store`: this reads catalogue data from MongoDB at render time,
// which fails if the build tries to prerender it statically.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({
    slug: '/outlet',
    defaults: { canonical: '/outlet' },
  });
  return metadata;
}

export default async function Page() {
  const products = await loadDiscount().catch(() => []);

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 }, px: { xs: 1.5, sm: 2 } }}>
      <Stack spacing={{ xs: 1.5, md: 2 }}>
        <Box sx={{ ...surfaceCardSx, p: surfaceCardPadding }}>
          <Typography component="h1" sx={{ fontSize: { xs: 19, md: 23 }, fontWeight: 800 }}>
            پیشنهادهای ویژه قنادی
          </Typography>
          <Typography
            sx={{ fontSize: { xs: 13, md: 13.5 }, color: 'text.secondary', mt: 0.5, maxWidth: 720 }}
          >
            مواد اولیه و ابزارهای قنادی که امروز با قیمت بهتر عرضه می‌شوند، یک‌جا.
          </Typography>
        </Box>

        {products.length > 0 ? (
          <SectionCard
            id="outlet-products"
            title="مواد و ابزار تخفیف‌دار"
            // The full, paginated set lives on the store listing — this page is
            // the campaign landing, so it shows the current batch and hands off
            // rather than reimplementing pagination over the same query.
            action={<SectionLink href="/store?sort=discount" label="همهٔ تخفیف‌ها" />}
          >
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(2, minmax(0, 1fr))',
                  sm: 'repeat(3, minmax(0, 1fr))',
                  md: 'repeat(4, minmax(0, 1fr))',
                },
                gap: { xs: 1.1, sm: 1.35, md: 1.5 },
                alignItems: 'stretch',
              }}
            >
              {products.map((product, index) => (
                <Box key={product.id} sx={{ minWidth: 0, '& .MuiCard-root': { height: '100%' } }}>
                  <ProductCard {...product} priorityImage={index < 2} />
                </Box>
              ))}
            </Box>
          </SectionCard>
        ) : (
          <Stack
            alignItems="center"
            gap={1}
            sx={{ ...surfaceCardSx, py: 6, px: 2, textAlign: 'center' }}
          >
            <Typography sx={{ fontSize: 16, fontWeight: 700 }}>
              فعلاً کالای تخفیف‌داری موجود نیست.
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              به‌زودی سر بزنید — تخفیف‌ها همین‌جا نمایش داده می‌شوند.
            </Typography>
            <Button
              component={Link}
              href="/store"
              variant="contained"
              startIcon={<StorefrontRoundedIcon />}
              sx={{ mt: 1, borderRadius: 1.5 }}
            >
              مشاهده همه محصولات
            </Button>
          </Stack>
        )}
      </Stack>
    </Container>
  );
}
