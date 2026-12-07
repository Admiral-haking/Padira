import { Inventory2Rounded, RefreshRounded } from '@mui/icons-material';
import { Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { adminCardSx } from '@/components/admin/admin-tokens';
import { formatDate } from '../marketplace-health-helpers';

export default function MarketplaceHealthHero(props: {
  generatedAt?: string | null;
  isValidating: boolean;
  isSyncingFrozen: boolean;
  onRefresh: () => void;
  onSyncFrozen: () => void;
}) {
  return (
    <Paper elevation={0} sx={{ ...adminCardSx, p: { xs: 2.5, md: 3.5 }, overflow: 'hidden' }}>
      <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={2}>
        <Box>
          <Typography variant="overline" color="text.secondary" sx={{ letterSpacing: 1 }}>
            Marketplace Health Center
          </Typography>
          <Typography variant="h4" fontWeight={950} sx={{ mt: 0.5 }}>
            داشبورد سلامت مارکت‌پلیس‌ها
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 1, maxWidth: 720, lineHeight: 1.9 }}
          >
            وضعیت اتصال، موجودی، سفارش‌های باز و خطاهای قابل تشخیص هر سرویس اینجا جمع می‌شود تا قبل
            از اینکه سفارش یا فروش از دست برود، مشکل خودش را لو بدهد.
          </Typography>
        </Box>
        <Stack alignItems={{ xs: 'stretch', md: 'flex-end' }} spacing={1}>
          <Button
            variant="contained"
            color="primary"
            startIcon={
              props.isValidating ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <RefreshRounded />
              )
            }
            onClick={props.onRefresh}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            به‌روزرسانی وضعیت
          </Button>
          <Button
            variant="outlined"
            color="primary"
            startIcon={
              props.isSyncingFrozen ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <Inventory2Rounded />
              )
            }
            onClick={props.onSyncFrozen}
            disabled={props.isSyncingFrozen}
            sx={{ borderRadius: 1, fontWeight: 900 }}
          >
            صفر کردن قفل‌شده‌ها
          </Button>
          <Typography variant="caption" color="text.secondary">
            آخرین تولید: {formatDate(props.generatedAt ?? null)}
          </Typography>
        </Stack>
      </Stack>
    </Paper>
  );
}
