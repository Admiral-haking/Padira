import Image from 'next/image';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ImageNotSupportedRoundedIcon from '@mui/icons-material/ImageNotSupportedRounded';
import type { SalesReportItem } from '../sales-report.types';
import { formatNumber } from '../sales-report.utils';

export function ProductMini({ item }: { item?: SalesReportItem }) {
  if (!item) return <Typography variant="body2">بدون داده</Typography>;
  return (
    <Stack direction="row" spacing={1.25} alignItems="center">
      <Box
        sx={{
          width: 52,
          height: 52,
          borderRadius: 1,
          overflow: 'hidden',
          bgcolor: 'action.hover',
          flexShrink: 0,
          display: 'grid',
          placeItems: 'center',
          border: 1,
          borderColor: 'divider',
        }}
      >
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.title}
            width={52}
            height={52}
            style={{ objectFit: 'cover', width: '100%', height: '100%' }}
          />
        ) : (
          <ImageNotSupportedRoundedIcon color="disabled" fontSize="small" />
        )}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2" fontWeight={900} sx={{ lineHeight: 1.6 }} noWrap>
          {item.title}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div">
          {item.variantSummary || item.sku || 'واریانت اصلی'}
        </Typography>
      </Box>
    </Stack>
  );
}

export function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Paper
      elevation={0}
      sx={(theme) => ({
        p: 2,
        minHeight: 104,
        border: 1,
        borderColor: 'divider',
        borderRadius: 1.5,
        bgcolor: alpha(theme.palette.primary.main, 0.035),
      })}
    >
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h6" fontWeight={950} sx={{ mt: 0.5 }}>
        {value}
      </Typography>
      {hint ? (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      ) : null}
    </Paper>
  );
}

export function FeaturedProductCard({
  title,
  item,
  value,
}: {
  title: string;
  item?: SalesReportItem;
  value?: string;
}) {
  return (
    <Paper elevation={0} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={2}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" fontWeight={950} mb={1}>
            {title}
          </Typography>
          <ProductMini item={item} />
        </Box>
        {value ? (
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            label={value}
            sx={{ flexShrink: 0, fontWeight: 800 }}
          />
        ) : null}
      </Stack>
    </Paper>
  );
}

export function PlatformBreakdownChips({ item }: { item: SalesReportItem }) {
  if (!item.platformBreakdown.length)
    return (
      <Typography variant="caption" color="text.secondary">
        بدون فروش
      </Typography>
    );
  return (
    <Stack direction="row" gap={0.75} flexWrap="wrap">
      {item.platformBreakdown.map((row) => (
        <Chip
          key={`${item.variantId}:${row.platform}:${row.vendorId}`}
          size="small"
          variant="outlined"
          label={`${row.platformLabel} / ${row.vendorLabel}: ${formatNumber(row.units)}`}
          sx={{ borderRadius: 1, maxWidth: 240 }}
        />
      ))}
    </Stack>
  );
}
