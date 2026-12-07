'use client';

import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { Box, Chip, Stack, Typography } from '@mui/material';

import type { ProductMarketplaceAvailability } from '../data';

type ProductMarketplaceAvailabilityProps = {
  items: ProductMarketplaceAvailability[];
};

function serviceTone(service: ProductMarketplaceAvailability['service']) {
  if (service === 'digikala') return 'error';
  if (service === 'snapp') return 'warning';
  return 'success';
}

export default function ProductMarketplaceAvailabilityPanel({
  items,
}: ProductMarketplaceAvailabilityProps) {
  if (!items.length) return null;

  return (
    <Stack
      spacing={1.5}
      sx={{
        p: { xs: 1.5, sm: 2 },
        borderRadius: 2,
        border: '1px solid',
        borderColor: 'divider',
        bgcolor: 'background.paper',
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
        <Inventory2OutlinedIcon fontSize="small" color="primary" />
        <Typography variant="subtitle2" fontWeight={800}>
          وضعیت موجودی در مارکت‌پلیس‌ها
        </Typography>
        <Chip size="small" color="info" variant="outlined" label={`${items.length} اتصال`} />
      </Stack>

      <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.9 }}>
        اعداد این بخش برای تصمیم‌گیری سریع نمایش داده می‌شوند. اگر رزرو وجود داشته باشد، جدا از
        موجودی آزاد نشان داده می‌شود تا مغایرت با موجودی سایت اشتباه برداشت نشود.
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {items.map((item) => (
          <Stack
            key={`${item.service}-${item.vendorId}`}
            spacing={0.75}
            sx={{
              p: 1.25,
              borderRadius: 1.5,
              bgcolor: 'rgba(var(--mui-palette-common-blackChannel) / 0.02)',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
              <Typography variant="body2" fontWeight={700}>
                {item.label}
              </Typography>
              <Chip
                size="small"
                color={serviceTone(item.service)}
                variant="outlined"
                label={item.vendorId}
              />
            </Stack>

            <Stack direction="row" gap={1} flexWrap="wrap">
              <Chip
                size="small"
                color={item.stock > 0 ? 'success' : 'default'}
                label={`موجودی ${item.stock.toLocaleString('fa-IR')}`}
              />
              {item.reserved ? (
                <Chip
                  size="small"
                  color="info"
                  variant="outlined"
                  label={`رزرو ${item.reserved.toLocaleString('fa-IR')}`}
                />
              ) : null}
              {item.rows > 1 ? (
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<InfoOutlinedIcon />}
                  label={`${item.rows.toLocaleString('fa-IR')} ردیف`}
                />
              ) : null}
            </Stack>
          </Stack>
        ))}
      </Box>
    </Stack>
  );
}
