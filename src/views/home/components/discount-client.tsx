'use client';

import ProductCard, { ProductCardProps } from '@/components/product';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Box, IconButton } from '@mui/material';
import { useHorizontalRail } from '@/hooks/use-horizontal-rail';
import ProductRailSeeAll from './product-rail-see-all';

type Props = {
  products: ProductCardProps[];
};

export default function DiscountClient({ products }: Props) {
  const { railRef, canGoBack, canGoForward, move } = useHorizontalRail();

  return (
    <Box sx={{ position: 'relative', px: 3, pb: 3 }}>
      <IconButton
        aria-label="محصولات قبلی"
        disabled={!canGoBack}
        onClick={() => move(-1)}
        sx={railButtonSx('right')}
      >
        <ChevronRightRoundedIcon />
      </IconButton>
      <IconButton
        aria-label="محصولات بعدی"
        disabled={!canGoForward}
        onClick={() => move(1)}
        sx={railButtonSx('left')}
      >
        <ChevronLeftRoundedIcon />
      </IconButton>
      <Box
        ref={railRef}
        sx={{
          display: 'flex',
          gap: 1,
          '@media (min-width: 1024px)': { gap: 2 },
          overflowX: 'auto',
          scrollSnapType: 'x proximity',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          alignItems: 'stretch',
          overscrollBehaviorInline: 'contain',
          scrollPaddingInline: { xs: 12, md: 20 },
        }}
      >
        {products.map((item, index) => (
          <Box
            key={item.id}
            sx={{
              minWidth: 0,
              flex: {
                xs: '0 0 calc((100% - 9.6px) / 2.2)',
                sm: '0 0 calc((100% - 17.6px) / 3.2)',
              },
              '@media (min-width: 768px)': {
                flex: '0 0 calc((100% - 25.6px) / 4.2)',
              },
              '@media (min-width: 1024px)': {
                flex: '0 0 calc((100% - 64px) / 5)',
              },
              scrollSnapAlign: 'start',
              '& .MuiCard-root': {
                height: '100%',
              },
            }}
          >
            <ProductCard {...item} priorityImage={index === 0} />
          </Box>
        ))}
        <Box sx={railItemSx}>
          <ProductRailSeeAll href="/store?sort=discount" />
        </Box>
      </Box>
    </Box>
  );
}

const railItemSx = {
  minWidth: 0,
  flex: { xs: '0 0 calc((100% - 9.6px) / 2.2)', sm: '0 0 calc((100% - 17.6px) / 3.2)' },
  '@media (min-width: 768px)': { flex: '0 0 calc((100% - 25.6px) / 4.2)' },
  '@media (min-width: 1024px)': { flex: '0 0 calc((100% - 64px) / 5)' },
  scrollSnapAlign: 'start',
} as const;

const railButtonSx = (side: 'left' | 'right') => ({
  display: { xs: 'none', lg: 'inline-flex' },
  position: 'absolute',
  top: '38%',
  [side]: 8,
  zIndex: 4,
  width: 32,
  height: 32,
  border: '1px solid',
  borderColor: 'divider',
  bgcolor: 'rgba(255,255,255,.94)',
  boxShadow: 'none',
  '& svg': { fontSize: 16 },
  '&:hover': { bgcolor: 'common.white', borderColor: 'grey.400' },
});
