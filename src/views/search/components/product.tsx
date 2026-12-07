import { Box, Chip, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { ProductSearchItem } from '../loaders';
import Link from 'next/link';
import Image from 'next/image';
import CurrencyMark from '@/components/product/currency-mark';

function formatPrice(price: number): string {
  return new Intl.NumberFormat('fa-IR').format(price);
}

export default function ProductSearchLink({
  title,
  slug,
  minPrice,
  maxPrice,
  images,
  inventoryTotal,
  activeInStockVariantCount,
}: ProductSearchItem) {
  const firstImage = images[0];
  const hasInventoryFacts =
    Number.isFinite(activeInStockVariantCount) && Number.isFinite(inventoryTotal);
  const inStock = hasInventoryFacts && ((activeInStockVariantCount ?? 0) > 0 || inventoryTotal > 0);

  const priceDisplay = (() => {
    if (minPrice === undefined || maxPrice === undefined) return null;
    if (minPrice === maxPrice) return formatPrice(maxPrice);
    return `${formatPrice(minPrice)} ~ ${formatPrice(maxPrice)}`;
  })();

  return (
    <Box
      component={Link}
      href={`/product/${slug}`}
      sx={{ display: 'block', textDecoration: 'none' }}
    >
      <Paper
        elevation={0}
        sx={{
          p: 1.5,
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          backgroundImage: 'none',
          borderRadius: 1,
          boxShadow: 'none',
          transition: 'border-color .15s, background-color .15s',
          '&:hover': {
            borderColor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.28)',
            bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.02)',
          },
        }}
      >
        <Stack direction="row" alignItems="center" gap={2}>
          {firstImage ? (
            <Box
              sx={{
                width: 72,
                height: 72,
                borderRadius: 1,
                overflow: 'hidden',
                flexShrink: 0,
                bgcolor: 'grey.100',
                p: 0.5,
              }}
            >
              <Image
                src={firstImage}
                width={72}
                height={72}
                alt={title}
                loading="lazy"
                style={{ objectFit: 'contain', width: '100%', height: '100%' }}
              />
            </Box>
          ) : (
            <Box
              sx={{
                width: 72,
                height: 72,
                borderRadius: 1,
                bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.88)',
                flexShrink: 0,
              }}
            />
          )}
          <Box flex={1} minWidth={0}>
            <Typography
              variant="body1"
              fontWeight={500}
              color="text.primary"
              sx={{
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                lineHeight: 1.55,
              }}
            >
              {title}
            </Typography>
            {priceDisplay && (
              <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.5 }}>
                <Typography
                  variant="body1"
                  color="primary.main"
                  fontWeight={900}
                  sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.3 }}
                >
                  {priceDisplay}
                </Typography>
                <CurrencyMark size={18} />
              </Stack>
            )}
            <Box sx={{ mt: 0.75 }}>
              <Chip
                label={!hasInventoryFacts ? 'وضعیت نامشخص' : inStock ? 'موجود' : 'ناموجود'}
                color={!hasInventoryFacts ? 'default' : inStock ? 'success' : 'default'}
                size="small"
                aria-label={
                  !hasInventoryFacts ? 'وضعیت موجودی نامشخص' : inStock ? 'موجود' : 'ناموجود'
                }
              />
            </Box>
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
}

export function ProductSearchLinkPlaceholder() {
  return (
    <Paper
      elevation={0}
      sx={{
        p: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
        backgroundImage: 'none',
        borderRadius: 1,
        boxShadow: 'none',
      }}
    >
      <Stack direction="row" alignItems="center" gap={2}>
        <Skeleton variant="rounded" width={72} height={72} sx={{ flexShrink: 0 }} />
        <Box flex={1}>
          <Skeleton variant="text" width="60%" height={24} />
          <Skeleton variant="text" width="40%" height={20} sx={{ mt: 0.5 }} />
          <Skeleton variant="rounded" width={60} height={22} sx={{ mt: 0.75 }} />
        </Box>
      </Stack>
    </Paper>
  );
}
