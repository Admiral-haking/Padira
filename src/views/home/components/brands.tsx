'use server';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { Box, Stack, Typography } from '@mui/material';
import Link from 'next/link';

import OptimizedImage from '@/components/image';
import SectionCard from '@/components/section-card';
import { loadTopBrands } from '@/lib/cache';

/**
 * Popular brands, as a centred grid of square tiles.
 *
 * Was a horizontal scroll rail of typographic tiles. Two things changed: brands
 * can now carry a logo (see the `Brand` model), and a grid shows the whole set at
 * once instead of hiding most of it behind a scroll a lot of visitors never try.
 *
 * A brand with no artwork still renders — its name is set large on the neutral
 * well instead — so the section never shows a hole while logos are being added.
 *
 * Tiles link to a search rather than a brand page, because no such route exists;
 * the search index already matches on the product's brand field.
 */
export default async function Brands() {
  const brands = await loadTopBrands();
  if (brands.length === 0) return null;

  return (
    <SectionCard id="home-brands" title="برندهای برتر">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, minmax(0, 1fr))',
            sm: 'repeat(4, minmax(0, 1fr))',
            lg: 'repeat(6, minmax(0, 1fr))',
          },
          gap: { xs: 0.75, md: 1 },
        }}
      >
        {brands.map((brand) => (
          <Box
            key={brand.name}
            component={Link}
            href={`/search?q=${encodeURIComponent(brand.name)}`}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 1.5,
              textDecoration: 'none',
              border: '1px solid',
              borderColor: 'divider',
              overflow: 'hidden',
              bgcolor: 'background.paper',
              transition: 'border-color .2s ease',
              '&:hover': { borderColor: 'text.primary' },
            }}
          >
            <Box
              sx={{
                position: 'relative',
                display: 'grid',
                placeItems: 'center',
                width: '100%',
                aspectRatio: '1.6 / 1',
                bgcolor: 'grey.100',
                px: 2,
              }}
            >
              {brand.mediaId ? (
                <OptimizedImage
                  src={`/api/media/${brand.mediaId}`}
                  alt={brand.name}
                  fill
                  sizes="(max-width: 600px) 45vw, (max-width: 1200px) 23vw, 190px"
                  // `contain`: a logo cropped to fill loses the part that makes it
                  // recognisable.
                  style={{ objectFit: 'contain', padding: '12%' }}
                />
              ) : (
                <Typography
                  component="span"
                  title={brand.name}
                  sx={{
                    fontSize: { xs: 15, md: 18 },
                    fontWeight: 700,
                    color: 'text.primary',
                    textAlign: 'center',
                    lineHeight: 1.4,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                  }}
                >
                  {brand.name}
                </Typography>
              )}
            </Box>

            <Stack
              direction="row"
              alignItems="center"
              justifyContent="center"
              gap="2px"
              sx={{
                minHeight: 34,
                fontSize: { xs: 11, md: 12 },
                fontWeight: 600,
                color: 'text.primary',
              }}
            >
              مشاهده محصولات
              <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            </Stack>
          </Box>
        ))}
      </Box>
    </SectionCard>
  );
}
