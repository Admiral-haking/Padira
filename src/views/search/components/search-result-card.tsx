'use client';

import ArticleRoundedIcon from '@mui/icons-material/ArticleRounded';
import CategoryRoundedIcon from '@mui/icons-material/CategoryRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import Image from 'next/image';
import Link from 'next/link';
import CurrencyMark from '@/components/product/currency-mark';
import { faNumber, formatPrice } from '@/components/product/card.shared';
import type { ReactElement } from 'react';
import type { SearchEntityType, SiteSearchItem } from '../loaders';

export const TYPE_LABELS: Record<SearchEntityType, string> = {
  product: 'کالا',
  category: 'دسته‌بندی',
  blogPost: 'بلاگ',
  page: 'صفحه',
};

export const TYPE_ICONS: Record<SearchEntityType, ReactElement> = {
  product: <Inventory2RoundedIcon fontSize="small" />,
  category: <CategoryRoundedIcon fontSize="small" />,
  blogPost: <ArticleRoundedIcon fontSize="small" />,
  page: <DescriptionRoundedIcon fontSize="small" />,
};

export function SearchResultCard({ item }: { item: SiteSearchItem }) {
  const isProduct = item.entityType === 'product';

  return (
    <Box component={Link} href={item.url} sx={{ display: 'block', textDecoration: 'none' }}>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.25, sm: isProduct ? 1.7 : 1.5 },
          height: '100%',
          border: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          backgroundImage: 'none',
          borderRadius: 1,
          boxShadow: 'none',
          transition: 'border-color .2s ease',
          '&:hover': { borderColor: 'text.primary' },
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: isProduct ? 'column' : 'row', md: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          gap={{ xs: 1.2, sm: isProduct ? 1.25 : 1.6, md: 1.6 }}
        >
          {item.imageUrl ? (
            <Box
              sx={{
                width: { xs: '100%', sm: isProduct ? '100%' : 72, md: 72 },
                height: { xs: 148, sm: isProduct ? 178 : 72, md: 72 },
                borderRadius: 1,
                overflow: 'hidden',
                flexShrink: 0,
                bgcolor: 'grey.100',
                p: isProduct ? 0.75 : 0,
              }}
            >
              <Image
                src={item.imageUrl}
                width={72}
                height={72}
                alt={item.title}
                loading="lazy"
                style={{
                  objectFit: isProduct ? 'contain' : 'cover',
                  width: '100%',
                  height: '100%',
                }}
              />
            </Box>
          ) : (
            <Box
              sx={{
                width: { xs: '100%', sm: isProduct ? '100%' : 72, md: 72 },
                height: { xs: 120, sm: isProduct ? 146 : 72, md: 72 },
                borderRadius: 1,
                bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.88)',
                color: 'text.secondary',
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {TYPE_ICONS[item.entityType]}
            </Box>
          )}
          <Box flex={1} minWidth={0}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 0.5 }}>
              <Chip
                icon={TYPE_ICONS[item.entityType]}
                label={TYPE_LABELS[item.entityType]}
                size="small"
                variant="outlined"
              />
            </Stack>
            <Typography
              variant="body1"
              fontWeight={600}
              color="text.primary"
              sx={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: isProduct ? 'normal' : 'nowrap',
                display: isProduct ? '-webkit-box' : 'block',
                WebkitLineClamp: isProduct ? 2 : 'unset',
                WebkitBoxOrient: isProduct ? 'vertical' : 'horizontal',
                lineHeight: isProduct ? 1.6 : undefined,
                minHeight: isProduct ? '3.2em' : undefined,
              }}
            >
              {item.title}
            </Typography>
            {item.excerpt ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{
                  mt: 0.5,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {item.excerpt}
              </Typography>
            ) : null}
            {isProduct && typeof item.price === 'number' ? (
              <Stack
                direction="row"
                alignItems="center"
                gap={0.75}
                sx={{ mt: 1, flexWrap: 'wrap' }}
              >
                <Typography
                  component="span"
                  sx={{ fontSize: { xs: 14, md: 16 }, fontWeight: 700, color: 'text.primary' }}
                >
                  {formatPrice(item.price)}
                </Typography>
                <CurrencyMark size={18} />
                {typeof item.discountPercent === 'number' && item.discountPercent > 0 ? (
                  <Typography
                    component="span"
                    sx={{
                      px: 0.6,
                      borderRadius: '4px',
                      bgcolor: 'rgba(238, 95, 21, 0.1)',
                      color: 'secondary.main',
                      fontSize: 11,
                      fontWeight: 700,
                      lineHeight: 1.6,
                    }}
                  >
                    {faNumber(item.discountPercent)}٪
                  </Typography>
                ) : null}
                {item.inStock === false ? (
                  <Typography component="span" sx={{ fontSize: 11, color: 'text.secondary' }}>
                    ناموجود
                  </Typography>
                ) : null}
              </Stack>
            ) : null}
          </Box>
        </Stack>
      </Paper>
    </Box>
  );
}
